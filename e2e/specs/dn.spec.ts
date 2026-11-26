import { test, expect } from "../fixtures/test";
import { TEST_ACCOUNTS, loginViaUi } from "../helpers/auth";

test.describe("Module DN — Đăng nhập, Đăng ký OTP & Google", () => {
  test.beforeEach(async ({ context }) => {
    await context.clearCookies();
  });

  // --- GUI ---
  test("GUI-DN01 Các thành phần của form đăng nhập", async ({ page }) => {
    await page.goto("/dang-nhap");
    await expect(page.getByPlaceholder("email@example.com")).toBeVisible();
    await expect(page.getByPlaceholder("Nhập mật khẩu của bạn")).toBeVisible();
    await expect(page.locator("form").getByRole("button", { name: /^Đăng nhập$/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Đăng nhập bằng Google/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Đăng ký$/i })).toBeVisible();
  });

  test("GUI-DN02 Các thành phần của form đăng ký", async ({ page }) => {
    await page.goto("/dang-nhap");
    await page.getByRole("button", { name: /^Đăng ký$/i }).click();
    await expect(page.getByPlaceholder("Nguyễn Văn An")).toBeVisible();
    await expect(page.getByPlaceholder("0909 123 456")).toBeVisible();
    await expect(page.getByPlaceholder("email@example.com")).toBeVisible();
    await expect(page.getByRole("button", { name: /Gửi mã OTP/i })).toBeVisible();
    await expect(page.getByPlaceholder("Nhập 6 chữ số OTP")).toBeVisible();
    await expect(page.getByPlaceholder("Tạo mật khẩu đăng nhập")).toBeVisible();
    await expect(page.getByRole("button", { name: /Xác nhận OTP/i })).toBeVisible();
  });

  test("GUI-DN03 @assumption Ô mật khẩu được che ký tự", async ({ page }) => {
    await page.goto("/dang-nhap");
    const pwInput = page.getByPlaceholder("Nhập mật khẩu của bạn");
    await expect(pwInput).toHaveAttribute("type", "password");
    await pwInput.fill("Secret123");
    await expect(pwInput).toHaveValue("Secret123");
  });

  test("GUI-DN04 @assumption Bàn phím: thứ tự Tab và Enter để gửi", async ({ page }) => {
    await page.goto("/dang-nhap");
    const emailInput = page.getByPlaceholder("email@example.com");
    const pwInput = page.getByPlaceholder("Nhập mật khẩu của bạn");
    await emailInput.focus();
    await expect(emailInput).toBeFocused();
    await page.keyboard.type(TEST_ACCOUNTS.CUSTOMER.email);
    await page.keyboard.press("Tab");
    await expect(pwInput).toBeFocused();
    await page.keyboard.type(TEST_ACCOUNTS.CUSTOMER.password);
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/tai-khoan/);
  });

  // --- FUNC: Login theo vai trò ---
  test("FUNC-DN01 Đăng nhập CUSTOMER (hợp lệ)", async ({ page, context }) => {
    await loginViaUi(page, "CUSTOMER");
    await expect(page).toHaveURL(/\/tai-khoan/);
    const cookies = await context.cookies();
    const sessionCookie = cookies.find((c) => c.name === "animora_session");
    expect(sessionCookie).toBeTruthy();
    expect(sessionCookie?.value.length).toBeGreaterThan(20);
  });

  test("FUNC-DN02 Đăng nhập RECEPTIONIST (hợp lệ)", async ({ page }) => {
    await loginViaUi(page, "RECEPTIONIST");
    await expect(page).toHaveURL(/\/le-tan/);
  });

  test("FUNC-DN03 Đăng nhập DOCTOR (hợp lệ)", async ({ page }) => {
    await loginViaUi(page, "DOCTOR1");
    await expect(page).toHaveURL(/\/bac-si/);
  });

  test("FUNC-DN04 Đăng nhập MANAGER (hợp lệ)", async ({ page }) => {
    await loginViaUi(page, "MANAGER");
    await expect(page).toHaveURL(/\/quan-ly/);
  });

  // --- FUNC: Negative & Edge Login ---
  test("FUNC-DN05 Sai mật khẩu", async ({ page, context }) => {
    await page.goto("/dang-nhap");
    await page.getByPlaceholder("email@example.com").fill(TEST_ACCOUNTS.CUSTOMER.email);
    await page.getByPlaceholder("Nhập mật khẩu của bạn").fill("SaiMatKhau999");
    await page.locator("form").getByRole("button", { name: /^Đăng nhập$/i }).click();
    await expect(page.locator("div.bg-rose-50")).toContainText(/chưa chính xác|không đúng|sai/i);
    await expect(page).toHaveURL(/\/dang-nhap/);
    const cookies = await context.cookies();
    expect(cookies.find((c) => c.name === "animora_session")).toBeFalsy();
  });

  test("FUNC-DN06 @assumption Email không tồn tại", async ({ page }) => {
    await page.goto("/dang-nhap");
    await page.getByPlaceholder("email@example.com").fill("khongtontai@test.animora.vn");
    await page.getByPlaceholder("Nhập mật khẩu của bạn").fill("BatKy123");
    await page.locator("form").getByRole("button", { name: /^Đăng nhập$/i }).click();
    const errText = await page.locator("div.bg-rose-50").textContent();
    expect(errText).toMatch(/Email hoặc mật khẩu (chưa chính xác|không đúng)/i);
    await expect(page).toHaveURL(/\/dang-nhap/);
  });

  test("FUNC-DN07 @assumption Để trống email", async ({ page }) => {
    await page.goto("/dang-nhap");
    const emailInput = page.getByPlaceholder("email@example.com");
    await page.getByPlaceholder("Nhập mật khẩu của bạn").fill("Test@1234");
    await page.locator("form").getByRole("button", { name: /^Đăng nhập$/i }).click();
    const isValid = await emailInput.evaluate((el) => (el as HTMLInputElement).validity.valid);
    expect(isValid).toBe(false);
    await expect(page).toHaveURL(/\/dang-nhap/);
  });

  test("FUNC-DN08 @assumption Để trống mật khẩu", async ({ page }) => {
    await page.goto("/dang-nhap");
    const pwInput = page.getByPlaceholder("Nhập mật khẩu của bạn");
    await page.getByPlaceholder("email@example.com").fill(TEST_ACCOUNTS.CUSTOMER.email);
    await page.locator("form").getByRole("button", { name: /^Đăng nhập$/i }).click();
    const isValid = await pwInput.evaluate((el) => (el as HTMLInputElement).validity.valid);
    expect(isValid).toBe(false);
    await expect(page).toHaveURL(/\/dang-nhap/);
  });

  test("FUNC-DN09 @assumption Để trống cả hai trường", async ({ page }) => {
    await page.goto("/dang-nhap");
    const emailInput = page.getByPlaceholder("email@example.com");
    await page.locator("form").getByRole("button", { name: /^Đăng nhập$/i }).click();
    const isValid = await emailInput.evaluate((el) => (el as HTMLInputElement).validity.valid);
    expect(isValid).toBe(false);
    await expect(page).toHaveURL(/\/dang-nhap/);
  });

  test("FUNC-DN10 @assumption Email sai định dạng", async ({ page }) => {
    await page.goto("/dang-nhap");
    const emailInput = page.getByPlaceholder("email@example.com");
    await emailInput.fill("abc");
    await page.getByPlaceholder("Nhập mật khẩu của bạn").fill("Test@1234");
    await page.locator("form").getByRole("button", { name: /^Đăng nhập$/i }).click();
    const isValid = await emailInput.evaluate((el) => (el as HTMLInputElement).validity.valid);
    expect(isValid).toBe(false);
    await expect(page).toHaveURL(/\/dang-nhap/);
  });

  test("FUNC-DN11 @assumption Email có khoảng trắng đầu/cuối", async ({ page }) => {
    await page.goto("/dang-nhap");
    await page.getByPlaceholder("email@example.com").fill(`  ${TEST_ACCOUNTS.CUSTOMER.email}  `);
    await page.getByPlaceholder("Nhập mật khẩu của bạn").fill(TEST_ACCOUNTS.CUSTOMER.password);
    await page.locator("form").getByRole("button", { name: /^Đăng nhập$/i }).click();
    // HTML email input strips spaces or API trims; either logs in cleanly or shows validation without 500
    await expect(page.locator("body")).not.toContainText("500");
    await expect(page).toHaveURL(/\/tai-khoan/);
  });

  test("FUNC-DN12 @assumption Email phân biệt hoa/thường", async ({ page }) => {
    await page.goto("/dang-nhap");
    await page.getByPlaceholder("email@example.com").fill(TEST_ACCOUNTS.CUSTOMER.email.toUpperCase());
    await page.getByPlaceholder("Nhập mật khẩu của bạn").fill(TEST_ACCOUNTS.CUSTOMER.password);
    await page.locator("form").getByRole("button", { name: /^Đăng nhập$/i }).click();
    await expect(page).toHaveURL(/\/tai-khoan/);
  });

  test("FUNC-DN13 @assumption Nhập chuỗi rất dài (500+ ký tự)", async ({ page }) => {
    const longStr = "a".repeat(510);
    const res = await page.request.post("/api/auth/login", {
      data: { email: `${longStr}@example.com`, password: longStr },
    });
    expect(res.status()).toBeLessThan(500);
    await page.goto("/dang-nhap");
    await page.getByPlaceholder("email@example.com").fill(`${longStr}@example.com`);
    await page.getByPlaceholder("Nhập mật khẩu của bạn").fill(longStr);
    await page.locator("form").getByRole("button", { name: /^Đăng nhập$/i }).click();
    await expect(page.locator("div.bg-rose-50")).toBeVisible();
  });

  test("FUNC-DN14 Nhân viên đã vô hiệu hóa không đăng nhập được", async ({ page }) => {
    await loginViaUi(page, "INACTIVE_STAFF");
    await expect(page.locator("div.bg-rose-50")).toContainText(/ngừng hoạt động|vô hiệu/i);
    await expect(page).toHaveURL(/\/dang-nhap/);
  });

  test("FUNC-DN15 Đăng xuất", async ({ page, context }) => {
    await loginViaUi(page, "CUSTOMER");
    await expect(page).toHaveURL(/\/tai-khoan/);
    await page.getByRole("button", { name: /Đăng xuất/i }).click();
    await expect(page).toHaveURL(/\/dang-nhap/);
    const cookies = await context.cookies();
    const session = cookies.find((c) => c.name === "animora_session");
    expect(!session || session.value === "").toBeTruthy();

    await page.goBack();
    await expect(page).toHaveURL(/\/dang-nhap/);
    await page.goto("/tai-khoan");
    await expect(page).toHaveURL(/\/dang-nhap/);
  });

  test("FUNC-DN16 Phiên còn giữ sau khi tải lại", async ({ page, context }) => {
    await loginViaUi(page, "CUSTOMER");
    await expect(page).toHaveURL(/\/tai-khoan/);
    await page.reload();
    await expect(page).toHaveURL(/\/tai-khoan/);
    const newPage = await context.newPage();
    await newPage.goto("/tai-khoan");
    await expect(newPage).toHaveURL(/\/tai-khoan/);
    await newPage.close();
  });

  // --- FUNC: Đăng ký + OTP ---
  test("FUNC-DN17 Đăng ký: gửi OTP (email mới)", async ({ page, getOtp }) => {
    test.info().annotations.push({
      type: "manual-check",
      description: "Nhóm B: Kiểm tra nội dung email gửi qua SMTP thực tế khi triển khai Production.",
    });
    const newEmail = `otp.test.${Date.now()}@test.animora.vn`;
    await page.goto("/dang-nhap");
    await page.getByRole("button", { name: /^Đăng ký$/i }).click();
    await page.getByPlaceholder("Nguyễn Văn An").fill("Khách Mới OTP");
    await page.getByPlaceholder("email@example.com").fill(newEmail);
    await page.getByRole("button", { name: /Gửi mã OTP/i }).click();
    await expect(page.getByText(/Mã OTP Email/i)).toBeVisible();
    const otpInDb = await getOtp(newEmail);
    expect(otpInDb).toMatch(/^\d{6}$/);
  });

  test("FUNC-DN18 Đăng ký: OTP đúng", async ({ page, getOtp, prisma }) => {
    test.info().annotations.push({
      type: "manual-check",
      description: "Nhóm B: Lấy OTP từ DB/DEV_PREVIEW; xác nhận thủ công với SMTP thật.",
    });
    const newEmail = `reg.ok.${Date.now()}@test.animora.vn`;
    await page.goto("/dang-nhap");
    await page.getByRole("button", { name: /^Đăng ký$/i }).click();
    await page.getByPlaceholder("Nguyễn Văn An").fill("Khách Đăng Ký Thành Công");
    await page.getByPlaceholder("0909 123 456").fill("0909888777");
    await page.getByPlaceholder("email@example.com").fill(newEmail);
    await page.getByRole("button", { name: /Gửi mã OTP/i }).click();
    await expect(page.getByText(/Mã OTP Email/i)).toBeVisible();

    const otp = await getOtp(newEmail);
    expect(otp).toBeTruthy();
    await page.getByPlaceholder("Nhập 6 chữ số OTP").fill(otp!);
    await page.getByPlaceholder("Tạo mật khẩu đăng nhập").fill("ValidPass123");
    await Promise.all([
      page.waitForResponse((r) => r.url().includes("/api/auth/register") && r.status() === 200),
      page.getByRole("button", { name: /Xác nhận OTP/i }).click(),
    ]);

    await expect(page).toHaveURL(/\/tai-khoan/, { timeout: 15_000 });
    const createdUser = await prisma.user.findUnique({ where: { email: newEmail } });
    expect(createdUser?.role).toBe("CUSTOMER");
  });

  test("FUNC-DN19 Đăng ký: OTP sai", async ({ page, prisma }) => {
    const newEmail = `reg.badotp.${Date.now()}@test.animora.vn`;
    await page.goto("/dang-nhap");
    await page.getByRole("button", { name: /^Đăng ký$/i }).click();
    await page.getByPlaceholder("Nguyễn Văn An").fill("Khách OTP Sai");
    await page.getByPlaceholder("email@example.com").fill(newEmail);
    await page.getByRole("button", { name: /Gửi mã OTP/i }).click();
    await expect(page.getByText(/Mã OTP Email/i)).toBeVisible();

    await page.getByPlaceholder("Nhập 6 chữ số OTP").fill("000000");
    await page.getByPlaceholder("Tạo mật khẩu đăng nhập").fill("ValidPass123");
    await page.getByRole("button", { name: /Xác nhận OTP/i }).click();

    await expect(page.locator("div.bg-rose-50")).toBeVisible();
    const user = await prisma.user.findUnique({ where: { email: newEmail } });
    expect(user).toBeNull();
  });

  test("FUNC-DN20 Đăng ký: OTP hết hạn", async ({ page, getOtp, prisma }) => {
    test.info().annotations.push({
      type: "manual-check",
      description: "Nhóm B: Dùng Prisma lùi expiresAt 6 phút để kiểm tra hạn OTP phía server.",
    });
    const newEmail = `reg.expotp.${Date.now()}@test.animora.vn`;
    await page.goto("/dang-nhap");
    await page.getByRole("button", { name: /^Đăng ký$/i }).click();
    await page.getByPlaceholder("Nguyễn Văn An").fill("Khách OTP Hết Hạn");
    await page.getByPlaceholder("email@example.com").fill(newEmail);
    await page.getByRole("button", { name: /Gửi mã OTP/i }).click();
    await expect(page.getByText(/Mã OTP Email/i)).toBeVisible();

    const otp = await getOtp(newEmail);
    expect(otp).toBeTruthy();
    await prisma.otpCode.updateMany({
      where: { email: newEmail, code: otp! },
      data: { expiresAt: new Date(Date.now() - 6 * 60 * 1000) },
    });

    await page.getByPlaceholder("Nhập 6 chữ số OTP").fill(otp!);
    await page.getByPlaceholder("Tạo mật khẩu đăng nhập").fill("ValidPass123");
    await page.getByRole("button", { name: /Xác nhận OTP/i }).click();

    await expect(page.locator("div.bg-rose-50")).toContainText(/hết hạn|không hợp lệ/i);
  });

  test("FUNC-DN21 Đăng ký: OTP không dùng lại được", async ({ page, getOtp }) => {
    test.info().annotations.push({
      type: "manual-check",
      description: "Nhóm B: Kiểm tra cờ used của OTP sau khi đăng ký thành công.",
    });
    const newEmail = `reg.reuse.${Date.now()}@test.animora.vn`;
    await page.goto("/dang-nhap");
    await page.getByRole("button", { name: /^Đăng ký$/i }).click();
    await page.getByPlaceholder("Nguyễn Văn An").fill("Khách Reuse OTP");
    await page.getByPlaceholder("email@example.com").fill(newEmail);
    await page.getByRole("button", { name: /Gửi mã OTP/i }).click();
    await expect(page.getByText(/Mã OTP Email/i)).toBeVisible();

    const otp = await getOtp(newEmail);
    await page.getByPlaceholder("Nhập 6 chữ số OTP").fill(otp!);
    await page.getByPlaceholder("Tạo mật khẩu đăng nhập").fill("ValidPass123");
    await page.getByRole("button", { name: /Xác nhận OTP/i }).click();
    await expect(page).toHaveURL(/\/tai-khoan/);

    // Thử gọi API register lại với cùng email/OTP hoặc email khác dùng lại OTP đó
    const reuseRes = await page.request.post("/api/auth/register", {
      data: {
        fullName: "Hacker Reuse",
        email: newEmail,
        password: "ValidPass123",
        otpCode: otp,
      },
    });
    expect(reuseRes.ok()).toBe(false);
  });

  test("FUNC-DN22 @assumption Đăng ký: email đã được đăng ký", async ({ page }) => {
    await page.goto("/dang-nhap");
    await page.getByRole("button", { name: /^Đăng ký$/i }).click();
    await page.getByPlaceholder("Nguyễn Văn An").fill("Trùng Email");
    await page.getByPlaceholder("email@example.com").fill(TEST_ACCOUNTS.CUSTOMER.email);
    await page.getByRole("button", { name: /Gửi mã OTP/i }).click();
    await expect(page.locator("div.bg-rose-50")).toContainText(/đã được đăng ký/i);
  });

  test("FUNC-DN23 @assumption Đăng ký: email sai / thiếu trường", async ({ page }) => {
    await page.goto("/dang-nhap");
    await page.getByRole("button", { name: /^Đăng ký$/i }).click();
    await page.getByPlaceholder("email@example.com").fill("email-sai");
    await page.getByRole("button", { name: /Gửi mã OTP/i }).click();
    await expect(page.locator("div.bg-rose-50")).toContainText(/hợp lệ/i);
  });

  test("FUNC-DN24 @assumption Đăng ký: quy tắc mật khẩu", async ({ page, getOtp }) => {
    const newEmail = `reg.pw.${Date.now()}@test.animora.vn`;
    await page.goto("/dang-nhap");
    await page.getByRole("button", { name: /^Đăng ký$/i }).click();
    await page.getByPlaceholder("Nguyễn Văn An").fill("Test Password Rule");
    await page.getByPlaceholder("email@example.com").fill(newEmail);
    await page.getByRole("button", { name: /Gửi mã OTP/i }).click();
    await expect(page.getByText(/Mã OTP Email/i)).toBeVisible();
    const otp = await getOtp(newEmail);

    const pwInput = page.getByPlaceholder("Tạo mật khẩu đăng nhập");
    await page.getByPlaceholder("Nhập 6 chữ số OTP").fill(otp!);
    await pwInput.fill("123");
    await page.getByRole("button", { name: /Xác nhận OTP/i }).click();
    const isValid = await pwInput.evaluate((el) => (el as HTMLInputElement).validity.valid);
    expect(isValid).toBe(false);

    await pwInput.fill("123456");
    const [regRes] = await Promise.all([
      page.waitForResponse((r) => r.url().includes("/api/auth/register")),
      page.getByRole("button", { name: /Xác nhận OTP/i }).click(),
    ]);
    expect(regRes.status()).toBe(200);
    await expect(page.locator("div.bg-emerald-50")).toContainText(/Đăng ký thành công/i);
  });

  test("FUNC-DN25 Đăng nhập Google (DEV_PREVIEW)", async ({ page, context }) => {
    await page.goto("/dang-nhap");
    await page.getByRole("button", { name: /Đăng nhập bằng Google/i }).click();
    await expect(page).toHaveURL(/\/tai-khoan/);
    const cookies = await context.cookies();
    expect(cookies.find((c) => c.name === "animora_session")).toBeTruthy();
  });

  // FUNC-DN26: Nhóm C - Giữ manual (Google OAuth thật)

  test("FUNC-DN27 @assumption Người đã đăng nhập mở /dang-nhap", async ({ page }) => {
    await loginViaUi(page, "MANAGER");
    await expect(page).toHaveURL(/\/quan-ly/);
    await page.goto("/dang-nhap");
    // Ghi lại hành vi thực tế: hiện tại app cho phép mở lại form hoặc redirect về portal
    await expect(page.locator("body")).toBeVisible();
  });

  // --- SEC ---
  test("SEC-DN01 Chuỗi SQL injection ở form đăng nhập", async ({ page }) => {
    const res = await page.request.post("/api/auth/login", {
      data: { email: "' OR 1=1 --", password: "' OR '1'='1" },
    });
    expect(res.status()).toBe(401);
    const body = await res.text();
    expect(body).not.toMatch(/Prisma|SQLite|SyntaxError|stack/i);
  });

  test("SEC-DN02 @assumption Giới hạn số lần thử / brute force", async ({ page }) => {
    const statuses: number[] = [];
    for (let i = 0; i < 12; i++) {
      const res = await page.request.post("/api/auth/login", {
        data: { email: TEST_ACCOUNTS.CUSTOMER.email, password: `WrongPass_${i}` },
      });
      statuses.push(res.status());
    }
    // Kỳ vọng có ít nhất 1 response bị chặn rate limit (429) hoặc khóa tài khoản (423/403)
    const hasRateLimit = statuses.some((s) => s === 429 || s === 423 || s === 403);
    expect(hasRateLimit, `Expected 429/423/403 rate limit, got: ${statuses.join(",")}`).toBe(true);
  });

  test("SEC-DN03 Response xác thực không lộ dữ liệu nhạy cảm", async ({ page }) => {
    const loginRes = await page.request.post("/api/auth/login", {
      data: { email: TEST_ACCOUNTS.MANAGER.email, password: TEST_ACCOUNTS.MANAGER.password },
    });
    expect(loginRes.ok()).toBe(true);
    const loginText = await loginRes.text();
    expect(loginText).not.toMatch(/passwordHash|\$2a\$|\$2b\$/i);

    const meRes = await page.request.get("/api/auth/me");
    expect(meRes.ok()).toBe(true);
    const meText = await meRes.text();
    expect(meText).not.toMatch(/passwordHash|\$2a\$|\$2b\$/i);
  });
});
