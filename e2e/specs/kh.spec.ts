import { test, expect } from "../fixtures/test";
import { TEST_ACCOUNTS } from "../helpers/auth";

test.describe("Module TK — Cổng Khách hàng & Hồ sơ Thú cưng", () => {
  test.beforeEach(async ({ resetDb }) => {
    await resetDb();
  });

  test("GUI-TK01 Bố cục cổng khách hàng", async ({ browser }) => {
    const ctx = await browser.newContext({
      storageState: TEST_ACCOUNTS.CUSTOMER.storageStatePath,
    });
    const page = await ctx.newPage();
    await page.goto("/tai-khoan");

    await expect(page.getByRole("button", { name: /Danh sách Thú cưng/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Lịch hẹn của tôi/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Lịch sử khám bệnh/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Hồ sơ cá nhân/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /\+ Đặt lịch khám \/ Spa/i })).toBeVisible();
    await ctx.close();
  });

  test("FUNC-TK01 Sửa hồ sơ", async ({ browser, prisma }) => {
    const ctx = await browser.newContext({
      storageState: TEST_ACCOUNTS.CUSTOMER.storageStatePath,
    });
    const page = await ctx.newPage();
    await page.goto("/tai-khoan");

    await page.getByRole("button", { name: /Hồ sơ cá nhân/i }).click();
    const inputs = page.locator("form input");
    await inputs.nth(1).fill("Nguyễn Minh Anh (Đã Sửa)");
    await inputs.nth(2).fill("0901999888");
    await inputs.nth(3).fill("99 Hai Bà Trưng, Q.1, TP.HCM");
    await page.getByRole("button", { name: /Lưu thay đổi/i }).click();

    await expect(page.getByText(/Đã cập nhật hồ sơ cá nhân thành công!/i)).toBeVisible();

    const updated = await prisma.user.findUnique({
      where: { email: TEST_ACCOUNTS.CUSTOMER.email },
    });
    expect(updated?.fullName).toBe("Nguyễn Minh Anh (Đã Sửa)");
    expect(updated?.phone).toBe("0901999888");
    expect(updated?.address).toBe("99 Hai Bà Trưng, Q.1, TP.HCM");
    await ctx.close();
  });

  test("FUNC-TK02 @assumption Kiểm tra dữ liệu hồ sơ", async ({ browser }) => {
    const ctx = await browser.newContext({
      storageState: TEST_ACCOUNTS.CUSTOMER.storageStatePath,
    });
    const page = await ctx.newPage();
    await page.goto("/tai-khoan");

    await page.getByRole("button", { name: /Hồ sơ cá nhân/i }).click();
    const emailInput = page.locator("form input").first();
    await expect(emailInput).toBeDisabled();

    // Xóa trống họ tên -> không lưu được
    const nameInput = page.locator("form input").nth(1);
    await nameInput.fill("");
    await page.getByRole("button", { name: /Lưu thay đổi/i }).click();

    const patchRes = await ctx.request.patch("/api/customer/profile", {
      data: { fullName: "   " },
    });
    expect(patchRes.status()).toBe(400);
    await ctx.close();
  });

  test("FUNC-TK03 Thêm thú cưng (đủ trường)", async ({ browser, prisma }) => {
    const ctx = await browser.newContext({
      storageState: TEST_ACCOUNTS.CUSTOMER.storageStatePath,
    });
    const page = await ctx.newPage();
    await page.goto("/tai-khoan");

    await page.getByRole("button", { name: /\+ Thêm thú cưng mới/i }).click();
    await page.getByPlaceholder("VD: Bơ, Mochi, Đậu...").fill("Mochi Mới");
    await page.locator("form select").first().selectOption("CAT");
    await page.getByPlaceholder("VD: Corgi, Mèo Anh lông ngắn...").fill("Scottish Fold");
    await page.locator('form input[type="date"]').fill("2024-05-15");
    await page.locator("form select").nth(1).selectOption("FEMALE");
    await page.locator("form select").nth(2).selectOption("YES");
    await page.getByPlaceholder("VD: Vàng trắng, lông dày 2 lớp").fill("Trắng kem tai cụp");
    await page.getByPlaceholder("VD: 90011800...").fill("985141000099999");

    const textareas = page.locator("form textarea");
    await textareas.nth(0).fill("Dị ứng cá ngừ");
    await textareas.nth(1).fill("Tiêm đủ 4 bệnh năm 2025");
    await textareas.nth(2).fill("Tẩy giun Drontal tháng 10");

    await page.getByRole("button", { name: /Lưu hồ sơ thú cưng/i }).click();
    await expect(page.getByText(/Đã thêm thú cưng mới vào sổ!/i)).toBeVisible();
    await expect(page.getByRole("heading", { name: "Mochi Mới" })).toBeVisible();

    const dbPet = await prisma.pet.findFirst({ where: { name: "Mochi Mới" } });
    expect(dbPet).toBeTruthy();
    expect(dbPet?.species).toBe("CAT");
    expect(dbPet?.breed).toBe("Scottish Fold");
    expect(dbPet?.isNeutered).toBe(true);
    expect(dbPet?.microchipCode).toBe("985141000099999");
    expect(dbPet?.allergies).toBe("Dị ứng cá ngừ");
    await ctx.close();
  });

  test("FUNC-TK04 @assumption Thêm thú cưng: trường bắt buộc", async ({ browser }) => {
    const ctx = await browser.newContext({
      storageState: TEST_ACCOUNTS.CUSTOMER.storageStatePath,
    });
    const page = await ctx.newPage();
    await page.goto("/tai-khoan");

    await page.getByRole("button", { name: /\+ Thêm thú cưng mới/i }).click();
    await page.getByRole("button", { name: /Lưu hồ sơ thú cưng/i }).click();

    const nameInput = page.getByPlaceholder("VD: Bơ, Mochi, Đậu...");
    const isInvalid = await nameInput.evaluate((el: HTMLInputElement) => !el.checkValidity());
    expect(isInvalid).toBe(true);

    const apiRes = await ctx.request.post("/api/customer/pets", {
      data: { name: "   ", species: "DOG" },
    });
    expect(apiRes.status()).toBe(400);
    await ctx.close();
  });

  test("FUNC-TK05 @assumption Ngày sinh thú cưng ở tương lai", async ({ browser, futureDate }) => {
    const ctx = await browser.newContext({
      storageState: TEST_ACCOUNTS.CUSTOMER.storageStatePath,
    });
    const page = await ctx.newPage();
    await page.goto("/tai-khoan");

    await page.getByRole("button", { name: /\+ Thêm thú cưng mới/i }).click();
    await page.getByPlaceholder("VD: Bơ, Mochi, Đậu...").fill("Bé Tương Lai");
    await page.locator('form input[type="date"]').fill(futureDate);
    await page.getByRole("button", { name: /Lưu hồ sơ thú cưng/i }).click();

    // Kỳ vọng hệ thống từ chối ngày sinh ở tương lai
    await expect(page.getByText(/ngày sinh không hợp lệ|tương lai/i)).toBeVisible();
    await ctx.close();
  });

  test("FUNC-TK06 Sửa thú cưng", async ({ browser, prisma }) => {
    const ctx = await browser.newContext({
      storageState: TEST_ACCOUNTS.CUSTOMER.storageStatePath,
    });
    const page = await ctx.newPage();
    await page.goto("/tai-khoan");

    const dogCard = page
      .locator("div.rounded-3xl.border")
      .filter({ hasText: "Bông (Chó Poodle)" });
    await dogCard.getByRole("button", { name: /Chỉnh sửa/i }).click();

    const nameInput = page.getByPlaceholder("VD: Bơ, Mochi, Đậu...");
    await nameInput.fill("Bông Poodle Updated");
    await page.getByRole("button", { name: /Lưu hồ sơ thú cưng/i }).click();

    await expect(page.getByText(/Đã cập nhật hồ sơ thú cưng!/i)).toBeVisible();
    const updated = await prisma.pet.findFirst({ where: { name: "Bông Poodle Updated" } });
    expect(updated).toBeTruthy();
    await ctx.close();
  });

  test("FUNC-TK07 Đánh dấu thú cưng DECEASED", async ({ browser, prisma }) => {
    const ctx = await browser.newContext({
      storageState: TEST_ACCOUNTS.CUSTOMER.storageStatePath,
    });
    const page = await ctx.newPage();
    await page.goto("/tai-khoan");

    const catCard = page.locator("div.rounded-3xl.border").filter({ hasText: "Mimi (Mèo Anh)" });
    await catCard.getByRole("button", { name: /Đánh dấu Đã mất/i }).click();

    await expect(page.getByText(/Đã đánh dấu bé Mimi \(Mèo Anh\) là "Đã mất"/i)).toBeVisible();

    const updated = await prisma.pet.findFirst({ where: { name: "Mimi (Mèo Anh)" } });
    expect(updated?.status).toBe("DECEASED");

    // Khi mở modal đặt lịch thành viên, thú cưng DECEASED không còn xuất hiện để đặt lịch
    await page.getByRole("button", { name: /\+ Đặt lịch khám \/ Spa/i }).click();
    await expect(page.getByText(/Mimi \(Mèo Anh\)/)).toHaveCount(0);
    await ctx.close();
  });

  test("FUNC-TK08 Danh sách lịch hẹn", async ({ browser }) => {
    const ctx = await browser.newContext({
      storageState: TEST_ACCOUNTS.CUSTOMER.storageStatePath,
    });
    const page = await ctx.newPage();
    await page.goto("/tai-khoan");

    await page.getByRole("button", { name: /Lịch hẹn của tôi/i }).click();
    await expect(page.getByText("ANM-9002")).toBeVisible();
    await expect(page.getByText("ANM-9003")).toBeVisible();
    // Không thấy lịch hẹn của Customer B (ANM-9004)
    await expect(page.getByText("ANM-9004")).toHaveCount(0);
    await ctx.close();
  });

  test("FUNC-TK09 Hủy một lịch hẹn sắp tới", async ({ browser, prisma }) => {
    const ctx = await browser.newContext({
      storageState: TEST_ACCOUNTS.CUSTOMER.storageStatePath,
    });
    const page = await ctx.newPage();
    await page.goto("/tai-khoan");

    await page.getByRole("button", { name: /Lịch hẹn của tôi/i }).click();
    const bookingCard = page.locator("div.rounded-2xl.border").filter({ hasText: "ANM-9003" });
    await bookingCard.getByRole("button", { name: /Tự hủy lịch/i }).click();

    await expect(page.getByText(/Đã hủy thành công lịch hẹn ANM-9003/i)).toBeVisible();

    const updated = await prisma.booking.findUnique({ where: { bookingCode: "ANM-9003" } });
    expect(updated?.status).toBe("CANCELLED");
    await ctx.close();
  });

  test("FUNC-TK10 Không hủy được lịch đã bắt đầu", async ({ browser, prisma }) => {
    await prisma.booking.update({
      where: { bookingCode: "ANM-9003" },
      data: { status: "IN_PROGRESS" },
    });

    const ctx = await browser.newContext({
      storageState: TEST_ACCOUNTS.CUSTOMER.storageStatePath,
    });
    const page = await ctx.newPage();
    await page.goto("/tai-khoan");

    await page.getByRole("button", { name: /Lịch hẹn của tôi/i }).click();
    const bookingCard = page.locator("div.rounded-2xl.border").filter({ hasText: "ANM-9003" });
    await expect(bookingCard.getByRole("button", { name: /Tự hủy lịch/i })).toHaveCount(0);
    await ctx.close();
  });

  test("FUNC-TK11 Lịch sử khám chỉ để xem", async ({ browser }) => {
    const ctx = await browser.newContext({
      storageState: TEST_ACCOUNTS.CUSTOMER.storageStatePath,
    });
    const page = await ctx.newPage();
    await page.goto("/tai-khoan");

    await page.getByRole("button", { name: /Lịch sử khám bệnh/i }).click();
    await expect(page.getByText("REC-PENDING-01")).toBeVisible();
    await expect(page.getByText("REC-DECEASED-01")).toBeVisible();

    // Chỉ có nút xem chi tiết, không có nút sửa/xóa bệnh án
    await page.getByRole("button", { name: /Xem chi tiết S\.O\.A\.P/i }).first().click();
    await expect(page.getByText(/S \(Subjective\) — Triệu chứng ghi nhận/i)).toBeVisible();
    await expect(page.locator("div.fixed textarea, div.fixed input")).toHaveCount(0);
    await ctx.close();
  });

  test("FUNC-TK12 In hóa đơn / phiếu khám của mình", async ({ browser, prisma }) => {
    const rec = await prisma.medicalRecord.findUnique({
      where: { recordCode: "REC-PENDING-01" },
    });
    const inv = await prisma.invoice.findUnique({
      where: { invoiceCode: "INV-PAID-SHOP3" },
    });

    const ctx = await browser.newContext({
      storageState: TEST_ACCOUNTS.CUSTOMER.storageStatePath,
    });
    const page = await ctx.newPage();

    const resRec = await page.goto(`/in/phieu-kham/${rec!.id}`);
    expect(resRec?.status()).toBeLessThan(400);
    await expect(page.getByText("REC-PENDING-01")).toBeVisible();

    const resInv = await page.goto(`/in/hoa-don/${inv!.id}`);
    expect(resInv?.status()).toBeLessThan(400);
    await expect(page.getByText("INV-PAID-SHOP3")).toBeVisible();
    await ctx.close();
  });

  test("FUNC-TK13 @assumption Trạng thái trống", async ({ browser, prisma }) => {
    // Tạo khách hàng mới chưa có thú cưng, lịch hẹn, bệnh án
    const newEmail = `empty.cust.${Date.now()}@test.animora.vn`;
    await prisma.user.create({
      data: {
        email: newEmail,
        fullName: "Khách Hàng Mới Trống",
        role: "CUSTOMER",
        isActive: true,
        emailVerified: true,
      },
    });

    const ctx = await browser.newContext();
    // Đặt cookie đăng nhập qua API hoặc chuyển trực tiếp sau login
    const page = await ctx.newPage();
    await page.goto("/dang-nhap");
    // Dùng API login nếu có passwordHash hoặc tạo với hash sẵn
    await prisma.user.update({
      where: { email: newEmail },
      data: {
        passwordHash: (
          await prisma.user.findUnique({ where: { email: TEST_ACCOUNTS.CUSTOMER.email } })
        )!.passwordHash,
      },
    });

    await ctx.request.post("/api/auth/login", {
      data: { email: newEmail, password: TEST_ACCOUNTS.CUSTOMER.password },
    });

    await page.goto("/tai-khoan");
    await expect(page.getByText(/Bạn chưa thêm thú cưng nào vào sổ hồ sơ/i)).toBeVisible();

    await page.getByRole("button", { name: /Lịch hẹn của tôi/i }).click();
    await expect(page.getByText(/Bạn chưa có lịch hẹn nào/i)).toBeVisible();

    await page.getByRole("button", { name: /Lịch sử khám bệnh/i }).click();
    await expect(page.getByText(/Chưa có hồ sơ khám bệnh nào/i)).toBeVisible();
    await ctx.close();
  });

  test("SEC-TK01 Customer chỉ thấy dữ liệu của mình", async ({ browser }) => {
    const ctx = await browser.newContext({
      storageState: TEST_ACCOUNTS.CUSTOMER.storageStatePath,
    });
    const page = await ctx.newPage();
    await page.goto("/tai-khoan");

    // Không thấy thú cưng của Customer B ("Bơ (Corgi)")
    await expect(page.getByText("Bơ (Corgi)")).toHaveCount(0);

    // Không thấy lịch hẹn của Customer B ("ANM-9004")
    await page.getByRole("button", { name: /Lịch hẹn của tôi/i }).click();
    await expect(page.getByText("ANM-9004")).toHaveCount(0);
    await ctx.close();
  });
});