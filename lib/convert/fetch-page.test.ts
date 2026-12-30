// @vitest-environment node
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { gzipSync } from "node:zlib";
import { afterAll, beforeAll, expect, test } from "vitest";

import { fetchPage } from "./fetch-page";

let server: Server;
let base: string;
const html = { "content-type": "text/html; charset=utf-8" };
const allowAll = { isBlocked: () => false };

beforeAll(async () => {
  server = createServer((req, res) => {
    switch (req.url) {
      case "/ok":
        return res.writeHead(200, html).end("<p>안녕</p>");
      case "/gzip":
        return res.writeHead(200, { ...html, "content-encoding": "gzip" }).end(gzipSync("<p>압축</p>"));
      case "/bomb":
        return res.writeHead(200, { ...html, "content-encoding": "gzip" }).end(gzipSync("a".repeat(100_000)));
      case "/big":
        return res.writeHead(200, html).end("a".repeat(100_000));
      case "/euc-kr":
        // "한글" in EUC-KR
        return res.writeHead(200, { "content-type": "text/html; charset=euc-kr" }).end(Buffer.from([0xc7, 0xd1, 0xb1, 0xdb]));
      case "/redirect":
        return res.writeHead(302, { location: "/ok" }).end();
      case "/to-metadata":
        return res.writeHead(302, { location: "http://169.254.169.254/latest" }).end();
      case "/loop":
        return res.writeHead(302, { location: "/loop" }).end();
      case "/404":
        return res.writeHead(404, html).end("no");
      case "/pdf":
        return res.writeHead(200, { "content-type": "application/pdf" }).end("%PDF");
      case "/slow":
        res.writeHead(200, html);
        return res.write("<p>");
    }
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(() => {
  server.closeAllConnections();
  server.close();
});

test.each([
  ["/ok", "<p>안녕</p>"],
  ["/gzip", "<p>압축</p>"],
  ["/euc-kr", "한글"],
  ["/redirect", "<p>안녕</p>"],
])("%s 의 HTML을 읽는다", async (path, expected) => {
  await expect(fetchPage(base + path, allowAll)).resolves.toMatchObject({ html: expected });
});

test("리다이렉트를 따라간 최종 주소를 돌려준다", async () => {
  await expect(fetchPage(`${base}/redirect`, allowAll)).resolves.toMatchObject({ url: `${base}/ok` });
});

test.each([
  ["/404", "bad-status"],
  ["/pdf", "not-html"],
  ["/big", "too-large"],
  ["/bomb", "too-large"],
  ["/slow", "timeout"],
  ["/loop", "fetch-failed"],
])("%s 는 %s 로 실패한다", async (path, code) => {
  await expect(
    fetchPage(base + path, { ...allowAll, maxBytes: 10_000, timeoutMs: 500 }),
  ).rejects.toMatchObject({ code });
});

test.each(["http://127.0.0.1/", "http://[::1]/", "http://0x7f.1/", "http://169.254.169.254/", "http://localhost/"])(
  "내부 주소 %s 는 거절한다",
  async (url) => {
    await expect(fetchPage(url)).rejects.toMatchObject({ code: "blocked" });
  },
);

test("도메인이 사설 주소로 해석되면 거절한다", async () => {
  await expect(
    fetchPage("http://intranet.example/", {
      resolve: async () => [{ address: "10.0.0.5", family: 4 }],
    }),
  ).rejects.toMatchObject({ code: "blocked" });
});

test("리다이렉트로 내부 주소에 가려 하면 거절한다", async () => {
  await expect(
    fetchPage(`${base}/to-metadata`, { isBlocked: (address) => address.startsWith("169.254.") }),
  ).rejects.toMatchObject({ code: "blocked" });
});

test("웹 주소가 아닌 프로토콜은 거절한다", async () => {
  await expect(fetchPage("file:///etc/passwd")).rejects.toMatchObject({ code: "invalid-url" });
});

test("연결할 수 없으면 fetch-failed 로 실패한다", async () => {
  await expect(fetchPage("http://127.0.0.1:1/", allowAll)).rejects.toMatchObject({ code: "fetch-failed" });
});
