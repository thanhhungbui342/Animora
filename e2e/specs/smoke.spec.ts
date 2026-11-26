import { test, expect } from "../fixtures/test";
import { loginViaUi } from "../helpers/auth";

test.describe("Phase 0 Smoke Test", () => {
  test("FUNC-DN04 @smoke Đăng nhập MANAGER thành công và vào /quan-ly", async ({ page }) => {
    await loginViaUi(page, "MANAGER");
    await expect(page).toHaveURL(/\/quan-ly/);
    await expect(page.getByText(/Quản trị|Doanh thu|ANIMORA/i).first()).toBeVisible();
  });
});
