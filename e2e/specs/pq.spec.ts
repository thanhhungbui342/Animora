import { test, expect } from "../fixtures/test";
import { TEST_ACCOUNTS, type TestRole } from "../helpers/auth";

test.describe("Module PQ — Phân quyền (RBAC), Bảo mật API & XSS/SQLi", () => {
  test("SEC-PQ01 Khách mở được các trang công khai", async ({ page, context }) => {
    await context.clearCookies();
    const publicRoutes = [
      "/",
      "/san-pham/hat-royal-canin-indoor-2kg",
      "/dat-lich",
      "/tra-cuu",
      "/dang-nhap",
    ];
    for (const route of publicRoutes) {
      const res = await page.goto(route);
      expect(res?.status(), `Route ${route} failed`).toBeLessThan(400);
      await expect(page).not.toHaveURL(/\/dang-nhap(?!$)/);
    }
  });

  test("SEC-PQ02 Khách bị chặn khỏi các portal", async ({ page, context }) => {
    await context.clearCookies();
    const protectedRoutes = [
      "/quan-ly",
      "/le-tan",
      "/bac-si",
      "/tai-khoan",
      "/in/chot-ca",
    ];
    for (const route of protectedRoutes) {
      await page.goto(route);
      await expect(page).toHaveURL(/\/dang-nhap/);
    }
  });

  test("SEC-PQ03 CUSTOMER không vào được portal nhân viên", async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: TEST_ACCOUNTS.CUSTOMER.storageStatePath });
    const page = await ctx.newPage();
    for (const route of ["/quan-ly", "/le-tan", "/bac-si"]) {
      await page.goto(route);
      await expect(page).toHaveURL(/\/tai-khoan\?notice=khong-du-quyen/);
    }
    await ctx.close();
  });

  test("SEC-PQ04 Hạn chế của RECEPTIONIST", async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: TEST_ACCOUNTS.RECEPTIONIST.storageStatePath });
    const page = await ctx.newPage();
    for (const route of ["/quan-ly", "/bac-si"]) {
      await page.goto(route);
      await expect(page).toHaveURL(/\/le-tan\?notice=khong-du-quyen/);
    }
    await ctx.close();
  });

  test("SEC-PQ05 Hạn chế của DOCTOR", async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: TEST_ACCOUNTS.DOCTOR1.storageStatePath });
    const page = await ctx.newPage();
    for (const route of ["/quan-ly", "/le-tan"]) {
      await page.goto(route);
      await expect(page).toHaveURL(/\/bac-si\?notice=khong-du-quyen/);
    }
    await ctx.close();
  });

  test("SEC-PQ06 MANAGER vào được mọi portal", async ({ browser, prisma }) => {
    const paidInv = await prisma.invoice.findFirst({ where: { status: "PAID" } });
    const ctx = await browser.newContext({ storageState: TEST_ACCOUNTS.MANAGER.storageStatePath });
    const page = await ctx.newPage();
    const routes = ["/quan-ly", "/le-tan", "/bac-si", "/tai-khoan", "/in/chot-ca"];
    if (paidInv) routes.push(`/in/hoa-don/${paidInv.id}`);

    for (const route of routes) {
      const res = await page.goto(route);
      expect(res?.status()).toBeLessThan(400);
      await expect(page).not.toHaveURL(/notice=khong-du-quyen/);
    }
    await ctx.close();
  });

  test("SEC-PQ07 API: customer gọi endpoint của Manager", async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: TEST_ACCOUNTS.CUSTOMER.storageStatePath });
    const endpoints = ["/api/manager/staff", "/api/reports/revenue"];
    for (const ep of endpoints) {
      const res = await ctx.request.get(ep);
      expect([401, 403], `${ep} returned ${res.status()}`).toContain(res.status());
    }
    await ctx.close();
  });

  test("SEC-PQ08 API: lễ tân gọi endpoint của Manager/kho", async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: TEST_ACCOUNTS.RECEPTIONIST.storageStatePath });
    const res1 = await ctx.request.post("/api/inventory/disposal", {
      data: { productId: "x", quantityChange: -1, reason: "test" },
    });
    expect([401, 403]).toContain(res1.status());

    const res2 = await ctx.request.get("/api/manager/promotions");
    expect([401, 403]).toContain(res2.status());
    await ctx.close();
  });

  test("SEC-PQ09 API: bác sĩ gọi endpoint POS", async ({ browser, prisma }) => {
    const pendingInv = await prisma.invoice.findFirst({ where: { status: "PENDING" } });
    const ctx = await browser.newContext({ storageState: TEST_ACCOUNTS.DOCTOR1.storageStatePath });
    const res1 = await ctx.request.get("/api/pos/invoices");
    expect([401, 403]).toContain(res1.status());

    if (pendingInv) {
      const res2 = await ctx.request.post(`/api/pos/invoices/${pendingInv.id}/pay`, {
        data: { paymentMethod: "CASH", cashReceived: 500000 },
      });
      expect([401, 403]).toContain(res2.status());
    }
    await ctx.close();
  });

  test("SEC-PQ10 API khi không có cookie", async ({ request }) => {
    const protectedEndpoints = [
      "/api/manager/staff",
      "/api/reports/revenue",
      "/api/pos/invoices",
      "/api/doctor/workspace",
      "/api/customer/pets",
      "/api/inventory",
    ];
    for (const ep of protectedEndpoints) {
      const res = await request.get(ep);
      expect(res.status(), `${ep} should be 401`).toBe(401);
    }
  });

  test("SEC-PQ11 Customer không đọc được dữ liệu của customer khác (IDOR)", async ({
    browser,
    prisma,
  }) => {
    const custB = await prisma.user.findUnique({ where: { email: TEST_ACCOUNTS.CUSTOMER2.email } });
    const petB = await prisma.pet.findFirst({ where: { ownerId: custB!.id } });
    expect(petB).toBeTruthy();

    const ctxA = await browser.newContext({ storageState: TEST_ACCOUNTS.CUSTOMER.storageStatePath });
    // Thử sửa pet của Customer B bằng tài khoản Customer A
    const patchRes = await ctxA.request.patch(`/api/customer/pets/${petB!.id}`, {
      data: { name: "Hacked Pet" },
    });
    expect([403, 404]).toContain(patchRes.status());

    // Lịch sử & pets của A không chứa dữ liệu của B
    const petsRes = await ctxA.request.get("/api/customer/pets");
    const petsBody = await petsRes.text();
    expect(petsBody).not.toContain(petB!.id);

    const histRes = await ctxA.request.get("/api/customer/history");
    const histBody = await histRes.text();
    expect(histBody).not.toContain("ANM-9004");
    await ctxA.close();
  });

  test("SEC-PQ12 Cookie JWT bị sửa", async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: TEST_ACCOUNTS.MANAGER.storageStatePath });
    const cookies = await ctx.cookies();
    const session = cookies.find((c) => c.name === "animora_session")!;
    const tampered = session.value.slice(0, -1) + (session.value.endsWith("A") ? "B" : "A");
    await ctx.addCookies([{ ...session, value: tampered }]);

    const page = await ctx.newPage();
    await page.goto("/quan-ly");
    await expect(page).toHaveURL(/\/dang-nhap/);

    const apiRes = await ctx.request.get("/api/manager/staff");
    expect(apiRes.status()).toBe(401);
    await ctx.close();
  });

  test("SEC-PQ13 @assumption Cookie bị xóa / hết hạn", async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: TEST_ACCOUNTS.MANAGER.storageStatePath });
    const page = await ctx.newPage();
    await page.goto("/quan-ly");
    await expect(page).toHaveURL(/\/quan-ly/);

    await ctx.clearCookies();
    await page.reload();
    await expect(page).toHaveURL(/\/dang-nhap/);
    await ctx.close();
  });

  test("SEC-PQ14 Cờ của cookie", async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: TEST_ACCOUNTS.MANAGER.storageStatePath });
    const cookies = await ctx.cookies();
    const session = cookies.find((c) => c.name === "animora_session");
    expect(session).toBeTruthy();
    expect(session?.httpOnly).toBe(true);
    expect(session?.sameSite).toBe("Lax");
    // Lưu ý: localhost HTTP nên secure=false, trên HTTPS production secure phải là true
    await ctx.close();
  });

  test("SEC-PQ15 XSS trong dữ liệu người dùng nhập", async ({ browser, futureDate }) => {
    const xssPayload = `<img src=x onerror=alert(1)>`;
    const ctx = await browser.newContext({ storageState: TEST_ACCOUNTS.CUSTOMER.storageStatePath });
    const page = await ctx.newPage();

    let dialogTriggered = false;
    page.on("dialog", async (dialog) => {
      dialogTriggered = true;
      await dialog.dismiss();
    });

    // Tạo thú cưng chứa payload XSS
    const createPetRes = await ctx.request.post("/api/customer/pets", {
      data: { name: xssPayload, species: "DOG", breed: "TestXSS" },
    });
    expect(createPetRes.ok()).toBe(true);

    // Tạo đặt lịch vãng lai chứa payload XSS
    await ctx.request.post("/api/bookings", {
      data: {
        isGuest: true,
        guestName: xssPayload,
        guestPhone: "0909000111",
        bookingDate: futureDate,
        startTime: "15:00",
        pets: [{ guestPetName: xssPayload, guestPetSpecies: "CAT", serviceIds: [] }],
      },
    });

    await page.goto("/tai-khoan");
    await expect(page.getByText(xssPayload).first()).toBeVisible();
    expect(dialogTriggered).toBe(false);
    await ctx.close();
  });

  test("SEC-PQ16 Chuỗi SQL injection trong các ô nhập", async ({ browser }) => {
    const sqli = `' OR 1=1 --`;
    const ctx = await browser.newContext({ storageState: TEST_ACCOUNTS.MANAGER.storageStatePath });
    const res1 = await ctx.request.get(`/api/bookings/lookup?bookingCode=${encodeURIComponent(sqli)}&phone=${encodeURIComponent(sqli)}`);
    expect(res1.status()).toBeLessThan(500);
    const t1 = await res1.text();
    expect(t1).not.toMatch(/SQLite|PrismaClientKnownRequestError|stack/i);

    const res2 = await ctx.request.get(`/api/manager/records?q=${encodeURIComponent(sqli)}`);
    expect(res2.status()).toBeLessThan(500);
    await ctx.close();
  });

  test("SEC-PQ17 @assumption Thông báo lỗi không lộ thông tin nội bộ", async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: TEST_ACCOUNTS.MANAGER.storageStatePath });
    const badRes = await ctx.request.get("/api/medical-records/non-existent-id-999");
    expect(badRes.status()).toBeGreaterThanOrEqual(400);
    expect(badRes.status()).toBeLessThan(500);
    const body = await badRes.text();
    expect(body).not.toMatch(/C:\\Users|prisma|node_modules|at Object\./i);
    await ctx.close();
  });

  test("SEC-PQ18 Hồ sơ đã khóa không sửa được qua API", async ({ browser, prisma }) => {
    const lockedRec = await prisma.medicalRecord.findFirst({ where: { isLocked: true } });
    expect(lockedRec).toBeTruthy();

    const ctx = await browser.newContext({ storageState: TEST_ACCOUNTS.DOCTOR1.storageStatePath });
    const res = await ctx.request.patch(`/api/medical-records/${lockedRec!.id}`, {
      data: { assessment: "Attempted tamper after lock" },
    });
    expect(res.ok()).toBe(false);
    expect([400, 403, 409]).toContain(res.status());
    await ctx.close();
  });

  test("SEC-PQ19 Hóa đơn đã thanh toán không thanh toán/sửa lại được qua API", async ({
    browser,
    prisma,
  }) => {
    const paidInv = await prisma.invoice.findFirst({ where: { status: "PAID" } });
    expect(paidInv).toBeTruthy();

    const ctx = await browser.newContext({ storageState: TEST_ACCOUNTS.RECEPTIONIST.storageStatePath });
    const payAgain = await ctx.request.post(`/api/pos/invoices/${paidInv!.id}/pay`, {
      data: { paymentMethod: "CASH", cashReceived: paidInv!.totalAmount },
    });
    expect(payAgain.ok()).toBe(false);

    const editPaid = await ctx.request.patch(`/api/pos/invoices/${paidInv!.id}/items`, {
      data: { items: [] },
    });
    expect(editPaid.ok()).toBe(false);
    await ctx.close();
  });

  test("SEC-PQ21 @assumption Đổi vai trò có hiệu lực", async ({ browser, prisma }) => {
    // Tạo user tạm để test đổi vai trò từ CUSTOMER -> RECEPTIONIST
    const tempEmail = `role.change.${Date.now()}@test.animora.vn`;
    const managerCtx = await browser.newContext({ storageState: TEST_ACCOUNTS.MANAGER.storageStatePath });
    const createRes = await managerCtx.request.post("/api/manager/staff", {
      data: {
        email: tempEmail,
        fullName: "Nhân sự Đổi Role",
        password: "Test@1234",
        role: "RECEPTIONIST",
      },
    });
    expect(createRes.ok()).toBe(true);
    const created = await createRes.json();
    const userId = created.staff?.id || created.id;

    // Đổi role sang DOCTOR trong DB/API
    await prisma.user.update({ where: { id: userId }, data: { role: "DOCTOR" } });

    const userCtx = await browser.newContext();
    const loginRes = await userCtx.request.post("/api/auth/login", {
      data: { email: tempEmail, password: "Test@1234" },
    });
    expect(loginRes.ok()).toBe(true);
    const loginData = await loginRes.json();
    expect(loginData.redirectTo).toBe("/bac-si");

    const page = await userCtx.newPage();
    await page.goto("/le-tan");
    await expect(page).toHaveURL(/\/bac-si\?notice=khong-du-quyen/);

    await userCtx.close();
    await managerCtx.close();
  });
});
