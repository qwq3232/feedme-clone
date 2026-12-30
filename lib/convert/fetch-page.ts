import { lookup } from "node:dns/promises";
import { request as httpRequest, type IncomingMessage } from "node:http";
import { request as httpsRequest } from "node:https";
import { isIP, type LookupFunction } from "node:net";
import type { Readable, Transform } from "node:stream";
import { createBrotliDecompress, createGunzip, createInflate } from "node:zlib";

import { isBlockedAddress } from "./address";
import { ConvertError } from "./errors";

const MAX_REDIRECTS = 5;
const USER_AGENT = "Mozilla/5.0 (compatible; UrlToMarkdown/1.0)";

const DECODERS = new Map<string, () => Transform>([
  ["gzip", createGunzip],
  ["deflate", createInflate],
  ["br", createBrotliDecompress],
]);

export type FetchPageOptions = {
  timeoutMs?: number;
  maxBytes?: number;
  isBlocked?: (address: string) => boolean;
  resolve?: (hostname: string) => Promise<{ address: string; family: number }[]>;
};

type Settings = Required<FetchPageOptions> & { signal: AbortSignal };

/** 공개 주소의 HTML만 가져온다. 리다이렉트마다 주소를 다시 검사한다. */
export async function fetchPage(
  url: string,
  {
    timeoutMs = 10_000,
    maxBytes = 5 * 1024 * 1024,
    isBlocked = isBlockedAddress,
    resolve = (hostname) => lookup(hostname, { all: true }),
  }: FetchPageOptions = {},
): Promise<{ url: string; html: string }> {
  const signal = AbortSignal.timeout(timeoutMs);
  const settings = { timeoutMs, maxBytes, isBlocked, resolve, signal };

  try {
    let target = parseUrl(url);
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const response = await send(target, settings);
      const status = response.statusCode ?? 0;
      const location = response.headers.location;

      if (status >= 300 && status < 400 && location) {
        response.destroy();
        target = parseUrl(new URL(location, target).href);
        continue;
      }
      return { url: target.href, html: await readHtml(response, settings) };
    }
    throw new ConvertError("fetch-failed");
  } catch (error) {
    if (signal.aborted) throw new ConvertError("timeout");
    if (error instanceof ConvertError) throw error;
    throw new ConvertError("fetch-failed");
  }
}

function parseUrl(value: string): URL {
  const url = URL.parse(value);
  if (!url || (url.protocol !== "http:" && url.protocol !== "https:")) {
    throw new ConvertError("invalid-url");
  }
  return url;
}

function send(url: URL, { isBlocked, resolve, signal }: Settings): Promise<IncomingMessage> {
  // IP를 직접 적은 주소는 DNS 조회를 거치지 않으므로 여기서 검사한다.
  const literal = url.hostname.replace(/^\[|\]$/g, "");
  if (isIP(literal) && isBlocked(literal)) throw new ConvertError("blocked");

  // 실제 연결에 쓰는 조회에서 검사해야 검사 뒤에 주소가 바뀌는 것을 막는다.
  const guardedLookup: LookupFunction = (hostname, options, callback) => {
    resolve(hostname).then(
      (addresses) => {
        if (!addresses.length || addresses.some(({ address }) => isBlocked(address))) {
          callback(new ConvertError("blocked"), "", 0);
        } else if (options.all) {
          callback(null, addresses);
        } else {
          callback(null, addresses[0].address, addresses[0].family);
        }
      },
      (error) => callback(error, "", 0),
    );
  };

  return new Promise((done, fail) => {
    const request = (url.protocol === "https:" ? httpsRequest : httpRequest)(url, {
      agent: false,
      lookup: guardedLookup,
      signal,
      headers: {
        "user-agent": USER_AGENT,
        accept: "text/html,application/xhtml+xml",
        "accept-encoding": "gzip, deflate, br",
        "accept-language": "ko,en;q=0.8",
      },
    });
    // 조회가 끝나지 않아도 시간 초과가 걸리게 한다.
    signal.addEventListener("abort", () => fail(signal.reason), { once: true });
    request.on("response", done);
    request.on("error", fail);
    request.end();
  });
}

async function readHtml(response: IncomingMessage, { maxBytes, signal }: Settings): Promise<string> {
  try {
    const status = response.statusCode ?? 0;
    if (status < 200 || status >= 300) throw new ConvertError("bad-status");

    const contentType = response.headers["content-type"] ?? "";
    if (!/^\s*(text\/html|application\/xhtml\+xml)/i.test(contentType)) {
      throw new ConvertError("not-html");
    }

    // 상한은 압축을 푼 크기에 건다.
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const chunk of decompress(response)) {
      signal.throwIfAborted();
      size += (chunk as Buffer).length;
      if (size > maxBytes) throw new ConvertError("too-large");
      chunks.push(chunk as Buffer);
    }
    return decode(Buffer.concat(chunks), contentType);
  } finally {
    response.destroy();
  }
}

function decompress(response: IncomingMessage): Readable {
  const encoding = response.headers["content-encoding"] ?? "";
  const decoder = DECODERS.get(encoding)?.();
  if (!decoder) return response;
  response.on("error", (error) => decoder.destroy(error));
  return response.pipe(decoder);
}

function decode(body: Buffer, contentType: string): string {
  const charset =
    /charset=["']?([\w-]+)/i.exec(contentType)?.[1] ??
    /<meta[^>]+charset=["']?([\w-]+)/i.exec(body.subarray(0, 4096).toString("latin1"))?.[1];
  try {
    return new TextDecoder(charset).decode(body);
  } catch {
    return new TextDecoder().decode(body);
  }
}
