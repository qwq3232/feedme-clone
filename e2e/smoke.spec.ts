import { expect, test } from "@playwright/test";

test("홈 화면이 열리고 주소 입력과 비활성 내보내기가 보인다", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveTitle("URL → Markdown");
  await expect(page.getByRole("textbox", { name: "웹 페이지 주소" })).toBeVisible();
  await expect(page.getByRole("button", { name: "내보내기" })).toBeDisabled();
});
