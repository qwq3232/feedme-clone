// @vitest-environment node
import { expect, test, vi } from "vitest";

import { POST } from "./route";

vi.mock("@/lib/convert/fetch-page", () => ({
  fetchPage: vi.fn(async (url: string) => ({
    url,
    html: '<html><head><title>글</title></head><body><div class="se-main-container"><p>네이버 본문입니다.</p></div></body></html>',
  })),
}));

const post = (body: string) => POST(new Request("http://app.test/api/convert", { method: "POST", body }));

test("네이버 PC 주소는 모바일에서 가져오되 원본 주소는 입력한 그대로 돌려준다", async () => {
  const url = "https://blog.naver.com/someone/1";
  const response = await post(JSON.stringify({ url }));
  await expect(response.json()).resolves.toMatchObject({ url, markdown: "네이버 본문입니다." });
});

test.each(["", "null", '{"url":1}', '{"url":"ftp://x"}', JSON.stringify({ url: `https://e.com/${"a".repeat(3000)}` })])(
  "잘못된 요청은 400 invalid-url 이다",
  async (body) => {
    const response = await post(body);
    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: "invalid-url" });
  },
);
