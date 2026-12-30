import { Defuddle } from "defuddle/node";
import { parseHTML } from "linkedom";

import { ConvertError } from "./errors";

export type Article = {
  title: string;
  author: string;
  url: string;
  markdown: string;
};

/** 네이버 블로그 PC 주소의 HTML에는 본문이 없어 모바일 주소에서 가져온다. */
export function toFetchUrl(url: string): string {
  const parsed = URL.parse(url);
  if (parsed?.hostname !== "blog.naver.com") return url;
  parsed.protocol = "https:";
  parsed.hostname = "m.blog.naver.com";
  return parsed.href;
}

export async function extractArticle(html: string, url: string): Promise<Article> {
  const { document } = parseHTML(html);
  const isNaver = new URL(url).hostname === "m.blog.naver.com";
  let author = "";

  if (isNaver) {
    for (const image of document.querySelectorAll("img[data-lazy-src]")) {
      image.setAttribute("src", image.getAttribute("data-lazy-src")!);
    }
    // defuddle이 문서를 바꾸기 전에 읽어 둔다.
    author = document.querySelector('meta[property="naverblog:nickname"]')?.getAttribute("content") ?? "";
  }

  const result = await Defuddle(document, url, {
    markdown: true,
    // 입력한 주소가 제3자 API로 전달되지 않게 한다.
    useAsync: false,
    ...(isNaver && document.querySelector(".se-main-container")
      ? { contentSelector: ".se-main-container" }
      : {}),
  });

  const markdown = result.content.trim();
  if (!markdown) throw new ConvertError("no-content");

  return {
    title: result.title.trim() || new URL(url).hostname,
    author: (author || result.author).trim(),
    url,
    markdown,
  };
}
