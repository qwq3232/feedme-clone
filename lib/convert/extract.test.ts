// @vitest-environment node
import { expect, test } from "vitest";

import { extractArticle, toFetchUrl } from "./extract";

test.each([
  ["https://blog.naver.com/someone/223000000000", "https://m.blog.naver.com/someone/223000000000"],
  ["http://blog.naver.com/someone/223000000000?fromRss=true", "https://m.blog.naver.com/someone/223000000000?fromRss=true"],
  ["https://m.blog.naver.com/someone/223000000000", "https://m.blog.naver.com/someone/223000000000"],
  ["https://example.com/blog.naver.com/a/1", "https://example.com/blog.naver.com/a/1"],
])("%s 는 %s 에서 가져온다", (input, expected) => {
  expect(toFetchUrl(input)).toBe(expected);
});

const paragraph = "본문 문장입니다. 충분히 긴 설명을 담고 있어 본문으로 인식됩니다. ".repeat(8);

test("정적 페이지에서 제목, 저자, 본문을 Markdown으로 뽑는다", async () => {
  const article = await extractArticle(
    `<html><head><title>글 제목</title><meta name="author" content="홍길동"></head>
     <body><nav>메뉴</nav><article><h2>소제목</h2><p>${paragraph}</p><ul><li>하나</li></ul></article></body></html>`,
    "https://example.com/post",
  );
  expect(article).toMatchObject({ title: "글 제목", author: "홍길동", url: "https://example.com/post" });
  expect(article.markdown).toContain("## 소제목");
  expect(article.markdown).toContain("- 하나");
  expect(article.markdown).not.toContain("메뉴");
});

test("네이버 블로그는 본문 영역만 읽고 지연 로딩 이미지와 닉네임을 살린다", async () => {
  const article = await extractArticle(
    `<html><head><meta property="og:title" content="네이버 글"><meta property="naverblog:nickname" content="블로거"></head>
     <body><div class="blog_authorArea"><a href="#">이웃추가</a></div>
     <div class="se-main-container"><p>${paragraph}</p>
     <img src="https://p.pstatic.net/a.png?type=w80_blur" data-lazy-src="https://p.pstatic.net/a.png?type=w800"></div></body></html>`,
    "https://m.blog.naver.com/someone/1",
  );
  expect(article).toMatchObject({ title: "네이버 글", author: "블로거" });
  expect(article.markdown).toContain("a.png?type=w800");
  expect(article.markdown).not.toContain("w80_blur");
  expect(article.markdown).not.toContain("이웃추가");
});

test("본문이 없는 페이지는 no-content 로 실패한다", async () => {
  await expect(
    extractArticle(`<html><head><title>앱</title></head><body><div id="root"></div></body></html>`, "https://e.com/"),
  ).rejects.toMatchObject({ code: "no-content" });
});
