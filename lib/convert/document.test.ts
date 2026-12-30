import { describe, expect, test } from "vitest";

import { isWebUrl, toFileName, toMarkdownDocument, withPrompt } from "./document";

describe("웹 주소 판별", () => {
  test.each(["https://example.com/a", "http://example.com", "  HTTPS://Example.com  "])(
    "%s 는 웹 주소다",
    (value) => expect(isWebUrl(value)).toBe(true),
  );

  test.each(["", "example.com", "ftp://example.com", "javascript:alert(1)", "https://", "https://a b.com"])(
    "%j 는 웹 주소가 아니다",
    (value) => expect(isWebUrl(value)).toBe(false),
  );
});

test("복사·다운로드 Markdown에는 제목, 저자, 원본 주소가 본문 앞에 들어간다", () => {
  expect(
    toMarkdownDocument({ title: "제목", author: "글쓴이", url: "https://e.com/a", markdown: "본문" }),
  ).toBe("# 제목\n\n- 저자: 글쓴이\n- 원본: https://e.com/a\n\n본문\n");
});

test("저자가 없으면 저자 줄을 넣지 않는다", () => {
  expect(
    toMarkdownDocument({ title: "제목", author: "", url: "https://e.com/a", markdown: "본문" }),
  ).toBe("# 제목\n\n- 원본: https://e.com/a\n\n본문\n");
});

test.each([
  ["한글 제목: 두 번째 / 이야기?", "한글 제목 두 번째 이야기.md"],
  ['a<b>c"d|e*f\\g', "a b c d e f g.md"],
  ["...", "document.md"],
  ["", "document.md"],
  ["CON", "CON_.md"],
])("제목 %j 의 파일 이름은 %j 이다", (title, expected) => {
  expect(toFileName(title)).toBe(expected);
});

test("긴 제목은 파일 이름 길이를 제한한다", () => {
  expect(toFileName("가".repeat(300))).toBe(`${"가".repeat(80)}.md`);
});

test("프롬프트는 본문 앞에 붙고, 비어 있으면 붙지 않는다", () => {
  expect(withPrompt("요약해줘", "본문")).toBe("요약해줘\n\n본문");
  expect(withPrompt("   ", "본문")).toBe("본문");
});
