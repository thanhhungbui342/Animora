import { test, expect } from "../fixtures/test";
import { TEST_ACCOUNTS } from "../helpers/auth";

test.describe("Module DL — Đặt lịch Khám bệnh & Spa", () => {
  test.beforeEach(async ({ resetDb }) => {
    await resetDb();
  });

  test("GUI-DL01 Bố cục form đặt lịch", async ({ page, context }) => {
    await context.clearCookies();
    await page.goto("/dat-lich");

    await expect(
      page.getByRole("heading", { name: /Đặt lịch Khám bệnh & Spa Thú cưng/i })
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /Khách thành viên/i })).toBeDisabled();
    await expect(page.getByRole("button", { name: /Đặt nhanh Khách vãng lai/i })).toBeVisible();
    await expect(page.getByRole("heading", { name: /1\. Chọn Thú cưng & Dịch vụ/i })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: /2\. Chọn Ngày, Bác sĩ & Khung giờ/i })
    ).toBeVisible();
    await expect(page.getByRole("heading", { name: /Tóm tắt Phiếu đặt lịch/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Xác nhận Đặt lịch ngay/i })).toBeVisible();
  });

  test("GUI-DL02 Trường nhập của khách và thành viên", async ({ browser, page, context }) => {
    // 1. Chế độ Khách vãng lai
    await context.clearCookies();
    await page.goto("/dat-lich");
    await expect(page.getByPlaceholder("VD: Nguyễn Văn A")).toBeVisible();
    await expect(page.getByPlaceholder("VD: 0909888777")).toBeVisible();
    await expect(page.getByPlaceholder("email@gmail.com")).toBeVisible();
    await expect(page.getByPlaceholder("VD: Cà Phê")).toBeVisible();

    // 2. Chế độ Thành viên (CUSTOMER có sẵn 2 thú cưng ALIVE)
    const memberCtx = await browser.newContext({
      storageState: TEST_ACCOUNTS.CUSTOMER.storageStatePath,
    });
    const memberPage = await memberCtx.newPage();
    await memberPage.goto("/dat-lich");

    await expect(memberPage.getByPlaceholder("VD: Nguyễn Văn A")).toHaveCount(0);
    await expect(memberPage.getByText("Chọn bé từ hồ sơ của bạn")).toBeVisible();
    await expect(memberPage.locator("select").first()).toContainText("Bông (Chó Poodle)");
    await memberCtx.close();
  });

  test("FUNC-DL01 Khách đặt lịch 1 thú cưng, 1 dịch vụ", async ({
    page,
    context,
    prisma,
    futureDate,
  }) => {
    await context.clearCookies();
    await page.goto("/dat-lich");

    await page.getByPlaceholder("VD: Nguyễn Văn A").fill("Trần Văn Khách");
    await page.getByPlaceholder("VD: 0909888777").fill("0911222333");
    await page.getByPlaceholder("email@gmail.com").fill("khach.dl01@example.com");
    await page.getByPlaceholder("VD: Cà Phê").fill("Mực");

    // Mặc định đã tick dịch vụ đầu tiên (Khám lâm sàng tổng quát 30p)
    await page.locator('input[type="date"]').fill(futureDate);
    await page.getByRole("button", { name: "14:00", exact: true }).click();
    await page.getByRole("button", { name: /Xác nhận Đặt lịch ngay/i }).click();

    await expect(page.getByText(/Đặt lịch thành công!/i)).toBeVisible();
    const codeText = await page.locator("span.font-mono").first().innerText();
    expect(codeText).toMatch(/^ANM-\d{4}$/);

    const dbBooking = await prisma.booking.findUnique({
      where: { bookingCode: codeText },
      include: { pets: { include: { services: true } } },
    });
    expect(dbBooking).toBeTruthy();
    expect(dbBooking?.isGuest).toBe(true);
    expect(dbBooking?.guestName).toBe("Trần Văn Khách");
    expect(dbBooking?.guestPhone).toBe("0911222333");
    expect(dbBooking?.bookingDate).toBe(futureDate);
    expect(dbBooking?.startTime).toBe("14:00");
    expect(dbBooking?.endTime).toBe("14:30");
    expect(dbBooking?.pets).toHaveLength(1);
    expect(dbBooking?.pets[0].guestPetName).toBe("Mực");
    expect(dbBooking?.pets[0].services).toHaveLength(1);
  });

  test("FUNC-DL02 Đặt lịch khách vãng lai không tạo User/Pet", async ({
    page,
    context,
    prisma,
    futureDate,
  }) => {
    await context.clearCookies();
    const userCountBefore = await prisma.user.count();
    const petCountBefore = await prisma.pet.count();

    await page.goto("/dat-lich");
    await page.getByPlaceholder("VD: Nguyễn Văn A").fill("Khách Vãng Lai 02");
    await page.getByPlaceholder("VD: 0909888777").fill("0977666555");
    await page.getByPlaceholder("VD: Cà Phê").fill("Bim Bim");
    await page.locator('input[type="date"]').fill(futureDate);
    await page.getByRole("button", { name: "14:30", exact: true }).click();
    await page.getByRole("button", { name: /Xác nhận Đặt lịch ngay/i }).click();

    await expect(page.getByText(/Đặt lịch thành công!/i)).toBeVisible();

    const userCountAfter = await prisma.user.count();
    const petCountAfter = await prisma.pet.count();
    expect(userCountAfter).toBe(userCountBefore);
    expect(petCountAfter).toBe(petCountBefore);
  });

  test("FUNC-DL03 Thành viên đặt lịch với thú cưng của mình", async ({
    browser,
    prisma,
    futureDate,
  }) => {
    const ctx = await browser.newContext({
      storageState: TEST_ACCOUNTS.CUSTOMER.storageStatePath,
    });
    const page = await ctx.newPage();
    await page.goto("/dat-lich");

    await page.locator('input[type="date"]').fill(futureDate);
    await page.getByRole("button", { name: "15:00", exact: true }).click();
    await page.getByRole("button", { name: /Xác nhận Đặt lịch ngay/i }).click();

    await expect(page.getByText(/Đặt lịch thành công!/i)).toBeVisible();
    const codeText = await page.locator("span.font-mono").first().innerText();

    const customer = await prisma.user.findUnique({
      where: { email: TEST_ACCOUNTS.CUSTOMER.email },
    });
    const dbBooking = await prisma.booking.findUnique({
      where: { bookingCode: codeText },
      include: { pets: { include: { pet: true } } },
    });
    expect(dbBooking?.isGuest).toBe(false);
    expect(dbBooking?.customerId).toBe(customer?.id);
    expect(dbBooking?.pets[0].pet?.name).toBe("Bông (Chó Poodle)");
    await ctx.close();
  });

  test("FUNC-DL04 Nhiều thú cưng trong một lịch hẹn", async ({
    browser,
    prisma,
    futureDate,
  }) => {
    const ctx = await browser.newContext({
      storageState: TEST_ACCOUNTS.CUSTOMER.storageStatePath,
    });
    const page = await ctx.newPage();
    await page.goto("/dat-lich");

    // Bé 1 mặc định chọn dịch vụ 30p; thêm Bé 2 chọn thêm dịch vụ 45p -> tổng 75p -> làm tròn 90p (3 ô)
    await page.getByRole("button", { name: /Thêm thú cưng vào phiếu/i }).click();
    const pet2Block = page.locator("div.rounded-2xl.border").filter({ hasText: "Thú cưng #2" });
    await pet2Block.getByRole("button", { name: /Siêu âm ổ bụng chuyên sâu/i }).click();

    await expect(page.getByText("90 phút (3 ô liên tiếp)")).toBeVisible();

    await page.locator('input[type="date"]').fill(futureDate);
    await page.getByRole("button", { name: "13:30", exact: true }).click();
    await page.getByRole("button", { name: /Xác nhận Đặt lịch ngay/i }).click();

    await expect(page.getByText(/Đặt lịch thành công!/i)).toBeVisible();
    const codeText = await page.locator("span.font-mono").first().innerText();

    const dbBooking = await prisma.booking.findUnique({
      where: { bookingCode: codeText },
      include: { pets: true },
    });
    expect(dbBooking?.pets).toHaveLength(2);
    expect(dbBooking?.totalDurationMinutes).toBe(90);
    expect(dbBooking?.startTime).toBe("13:30");
    expect(dbBooking?.endTime).toBe("15:00");
    await ctx.close();
  });

  test("FUNC-DL05 Khóa slot: bội số 30 phút", async ({ page, context, prisma, futureDate }) => {
    await context.clearCookies();
    await page.goto("/dat-lich");

    // Bỏ dịch vụ 30p mặc định, chọn dịch vụ 45p -> khóa 60p (2 ô)
    await page.getByRole("button", { name: /Khám lâm sàng tổng quát/i }).click();
    await page.getByRole("button", { name: /Siêu âm ổ bụng chuyên sâu/i }).click();
    await expect(page.getByText("60 phút (2 ô liên tiếp)")).toBeVisible();

    await page.getByPlaceholder("VD: Nguyễn Văn A").fill("Khách Slot 45p");
    await page.getByPlaceholder("VD: 0909888777").fill("0912000111");
    await page.getByPlaceholder("VD: Cà Phê").fill("Lu");
    await page.locator('input[type="date"]').fill(futureDate);
    await page.getByRole("button", { name: "14:00", exact: true }).click();
    await page.getByRole("button", { name: /Xác nhận Đặt lịch ngay/i }).click();

    await expect(page.getByText(/Đặt lịch thành công!/i)).toBeVisible();
    const codeText = await page.locator("span.font-mono").first().innerText();

    const dbBooking = await prisma.booking.findUnique({ where: { bookingCode: codeText } });
    expect(dbBooking?.totalDurationMinutes).toBe(60);
    expect(dbBooking?.startTime).toBe("14:00");
    expect(dbBooking?.endTime).toBe("15:00");
  });

  test("FUNC-DL06 Slot đã khóa không chọn được nữa", async ({
    page,
    context,
    prisma,
    futureDate,
  }) => {
    await context.clearCookies();
    const doc1 = await prisma.user.findUnique({ where: { email: TEST_ACCOUNTS.DOCTOR1.email } });

    // Tạo sẵn lịch 90p (15:00 -> 16:30) cho DOCTOR1
    await prisma.booking.create({
      data: {
        bookingCode: "ANM-7701",
        isGuest: true,
        guestName: "Khách Giữ Slot",
        guestPhone: "0900000001",
        doctorId: doc1!.id,
        bookingDate: futureDate,
        startTime: "15:00",
        endTime: "16:30",
        totalDurationMinutes: 90,
        status: "CONFIRMED",
      },
    });

    await page.goto("/dat-lich");
    await page.locator('input[type="date"]').fill(futureDate);
    await page.locator("select").last().selectOption(doc1!.id);

    await expect(page.getByRole("button", { name: "15:00", exact: true })).toBeDisabled();
    await expect(page.getByRole("button", { name: "15:30", exact: true })).toBeDisabled();
    await expect(page.getByRole("button", { name: "16:00", exact: true })).toBeDisabled();
    await expect(page.getByRole("button", { name: "16:30", exact: true })).toBeEnabled();
  });

  test("FUNC-DL07 Biên giờ mở cửa", async ({ page, context, futureDate }) => {
    await context.clearCookies();
    await page.goto("/dat-lich");
    await page.locator('input[type="date"]').fill(futureDate);

    await expect(page.getByRole("button", { name: "06:30", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "07:00", exact: true })).toBeEnabled();
    await expect(page.getByRole("button", { name: "19:30", exact: true })).toBeEnabled();
    await expect(page.getByRole("button", { name: "20:00", exact: true })).toHaveCount(0);
  });

  test("FUNC-DL08 Lịch không được kéo dài quá giờ đóng cửa", async ({
    page,
    context,
    futureDate,
  }) => {
    await context.clearCookies();
    await page.goto("/dat-lich");

    // Chọn dịch vụ 90p -> slot cuối cùng hợp lệ là 18:30 (18:30 + 90p = 20:00)
    await page.getByRole("button", { name: /Khám lâm sàng tổng quát/i }).click();
    await page.getByRole("button", { name: /Spa & Cắt tỉa tạo kiểu trọn gói/i }).click();
    await page.locator('input[type="date"]').fill(futureDate);

    await expect(page.getByRole("button", { name: "18:30", exact: true })).toBeEnabled();
    await expect(page.getByRole("button", { name: "19:00", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "19:30", exact: true })).toHaveCount(0);
  });

  test("FUNC-DL09 Bật nghỉ trưa thì ẩn 12:00-13:30", async ({
    page,
    context,
    prisma,
    futureDate,
  }) => {
    await context.clearCookies();
    await prisma.clinicSettings.update({
      where: { id: "default" },
      data: { lunchBreakEnabled: true },
    });

    await page.goto("/dat-lich");
    await page.locator('input[type="date"]').fill(futureDate);

    await expect(page.getByText(/đang bật khung giờ nghỉ trưa/i)).toBeVisible();
    await expect(page.getByRole("button", { name: "11:30", exact: true })).toBeEnabled();
    await expect(page.getByRole("button", { name: "12:00", exact: true })).toBeDisabled();
    await expect(page.getByRole("button", { name: "12:30", exact: true })).toBeDisabled();
    await expect(page.getByRole("button", { name: "13:00", exact: true })).toBeDisabled();
    await expect(page.getByRole("button", { name: "13:30", exact: true })).toBeEnabled();
  });

  test("FUNC-DL10 Tắt nghỉ trưa thì mở 12:00-13:30", async ({
    page,
    context,
    prisma,
    futureDate,
  }) => {
    await context.clearCookies();
    await prisma.clinicSettings.update({
      where: { id: "default" },
      data: { lunchBreakEnabled: false },
    });

    await page.goto("/dat-lich");
    await page.locator('input[type="date"]').fill(futureDate);

    await expect(page.getByRole("button", { name: "12:00", exact: true })).toBeEnabled();
    await expect(page.getByRole("button", { name: "12:30", exact: true })).toBeEnabled();
    await expect(page.getByRole("button", { name: "13:00", exact: true })).toBeEnabled();
  });

  test("FUNC-DL11 Tự phân công chọn bác sĩ ít lịch nhất", async ({
    page,
    context,
    prisma,
    futureDate,
  }) => {
    await context.clearCookies();
    const doc1 = await prisma.user.findUnique({ where: { email: TEST_ACCOUNTS.DOCTOR1.email } });
    const doc2 = await prisma.user.findUnique({ where: { email: TEST_ACCOUNTS.DOCTOR2.email } });
    const doc3 = await prisma.user.findUnique({ where: { email: TEST_ACCOUNTS.DOCTOR3.email } });

    // Trên futureDate, seed đã có 2 lịch cho doc1 (09:00 và 10:00). Thêm 1 lịch cho doc2 -> doc3 có 0 lịch (ít nhất)
    await prisma.booking.create({
      data: {
        bookingCode: "ANM-7702",
        isGuest: true,
        guestName: "Khách Doc2",
        guestPhone: "0900000002",
        doctorId: doc2!.id,
        bookingDate: futureDate,
        startTime: "08:00",
        endTime: "08:30",
        totalDurationMinutes: 30,
        status: "CONFIRMED",
      },
    });

    await page.goto("/dat-lich");
    await page.getByPlaceholder("VD: Nguyễn Văn A").fill("Khách Auto Assign");
    await page.getByPlaceholder("VD: 0909888777").fill("0912333444");
    await page.getByPlaceholder("VD: Cà Phê").fill("Bông Gòn");
    await page.locator('input[type="date"]').fill(futureDate);
    await page.getByRole("button", { name: "16:00", exact: true }).click();
    await page.getByRole("button", { name: /Xác nhận Đặt lịch ngay/i }).click();

    await expect(page.getByText(/Đặt lịch thành công!/i)).toBeVisible();
    const codeText = await page.locator("span.font-mono").first().innerText();

    const dbBooking = await prisma.booking.findUnique({ where: { bookingCode: codeText } });
    expect(dbBooking?.autoAssigned).toBe(true);
    expect(dbBooking?.doctorId).toBe(doc3!.id);
    expect(dbBooking?.doctorId).not.toBe(doc1!.id);
  });

  test("FUNC-DL12 Chọn một bác sĩ cụ thể", async ({ page, context, prisma, futureDate }) => {
    await context.clearCookies();
    const doc2 = await prisma.user.findUnique({ where: { email: TEST_ACCOUNTS.DOCTOR2.email } });

    await page.goto("/dat-lich");
    await page.getByPlaceholder("VD: Nguyễn Văn A").fill("Khách Chọn BS2");
    await page.getByPlaceholder("VD: 0909888777").fill("0912444555");
    await page.getByPlaceholder("VD: Cà Phê").fill("Mốc");
    await page.locator('input[type="date"]').fill(futureDate);
    await page.locator("select").last().selectOption(doc2!.id);
    await page.getByRole("button", { name: "16:00", exact: true }).click();
    await page.getByRole("button", { name: /Xác nhận Đặt lịch ngay/i }).click();

    await expect(page.getByText(/Đặt lịch thành công!/i)).toBeVisible();
    const codeText = await page.locator("span.font-mono").first().innerText();

    const dbBooking = await prisma.booking.findUnique({ where: { bookingCode: codeText } });
    expect(dbBooking?.autoAssigned).toBe(false);
    expect(dbBooking?.doctorId).toBe(doc2!.id);
  });

  test("FUNC-DL13 Bác sĩ không trực ca đó", async ({ page, context, prisma, futureDate }) => {
    await context.clearCookies();
    const doc2 = await prisma.user.findUnique({ where: { email: TEST_ACCOUNTS.DOCTOR2.email } });
    const [y, m, d] = futureDate.split("-").map(Number);
    const dow = new Date(y, m - 1, d).getDay();

    // Tắt ca sáng (07:00 - 13:30) của DOCTOR2 vào ngày futureDate
    await prisma.workSchedule.update({
      where: { doctorId_dayOfWeek: { doctorId: doc2!.id, dayOfWeek: dow } },
      data: { morningShift: false, afternoonShift: true },
    });

    await page.goto("/dat-lich");
    await page.locator('input[type="date"]').fill(futureDate);
    await page.locator("select").last().selectOption(doc2!.id);

    await expect(page.getByRole("button", { name: "09:00", exact: true })).toBeDisabled();
    await expect(page.getByRole("button", { name: "13:00", exact: true })).toBeDisabled();
    await expect(page.getByRole("button", { name: "13:30", exact: true })).toBeEnabled();
  });

  test("FUNC-DL14 Bác sĩ nghỉ phép thì đóng slot", async ({
    page,
    context,
    prisma,
    futureDate,
  }) => {
    await context.clearCookies();
    const doc3 = await prisma.user.findUnique({ where: { email: TEST_ACCOUNTS.DOCTOR3.email } });

    await prisma.doctorLeave.create({
      data: {
        doctorId: doc3!.id,
        leaveDate: futureDate,
        shift: "AFTERNOON",
        isEmergency: false,
        reason: "Nghỉ phép buổi chiều",
      },
    });

    await page.goto("/dat-lich");
    await page.locator('input[type="date"]').fill(futureDate);
    await page.locator("select").last().selectOption(doc3!.id);

    await expect(page.getByRole("button", { name: "10:00", exact: true })).toBeEnabled();
    await expect(page.getByRole("button", { name: "13:30", exact: true })).toBeDisabled();
    await expect(page.getByRole("button", { name: "15:00", exact: true })).toBeDisabled();
  });

  test("FUNC-DL15 Lịch vắt qua ranh giới ca", async ({ page, context, prisma, futureDate }) => {
    await context.clearCookies();
    const doc2 = await prisma.user.findUnique({ where: { email: TEST_ACCOUNTS.DOCTOR2.email } });
    const [y, m, d] = futureDate.split("-").map(Number);
    const dow = new Date(y, m - 1, d).getDay();

    // Bác sĩ 2 chỉ trực ca sáng (07:00 - 13:30), nghỉ ca chiều
    await prisma.workSchedule.update({
      where: { doctorId_dayOfWeek: { doctorId: doc2!.id, dayOfWeek: dow } },
      data: { morningShift: true, afternoonShift: false },
    });

    await page.goto("/dat-lich");
    // Chọn dịch vụ 45p (khóa 60p): nếu bắt đầu 13:00 -> kết thúc 14:00 (vắt sang ca chiều) -> bị khóa
    await page.getByRole("button", { name: /Khám lâm sàng tổng quát/i }).click();
    await page.getByRole("button", { name: /Siêu âm ổ bụng chuyên sâu/i }).click();

    await page.locator('input[type="date"]').fill(futureDate);
    await page.locator("select").last().selectOption(doc2!.id);

    await expect(page.getByRole("button", { name: "12:30", exact: true })).toBeEnabled();
    await expect(page.getByRole("button", { name: "13:00", exact: true })).toBeDisabled();
  });

  test("FUNC-DL16 Chặn đặt trùng (2 trình duyệt)", async ({
    browser,
    prisma,
    futureDate,
  }) => {
    const doc3 = await prisma.user.findUnique({ where: { email: TEST_ACCOUNTS.DOCTOR3.email } });
    const svc = await prisma.service.findFirst({ where: { isActive: true } });

    const ctx1 = await browser.newContext();
    const ctx2 = await browser.newContext();

    const payload = (idx: number) => ({
      forceGuest: true,
      guestName: `Khách Trùng ${idx}`,
      guestPhone: `098800000${idx}`,
      bookingDate: futureDate,
      startTime: "17:00",
      doctorId: doc3!.id,
      pets: [{ guestPetName: `Pet ${idx}`, guestPetSpecies: "DOG", serviceIds: [svc!.id] }],
    });

    const [res1, res2] = await Promise.all([
      ctx1.request.post("/api/bookings", { data: payload(1) }),
      ctx2.request.post("/api/bookings", { data: payload(2) }),
    ]);

    const statuses = [res1.status(), res2.status()].sort();
    expect(statuses).toEqual([201, 409]);

    const sameSlotBookings = await prisma.booking.findMany({
      where: { doctorId: doc3!.id, bookingDate: futureDate, startTime: "17:00" },
    });
    expect(sameSlotBookings).toHaveLength(1);

    await ctx1.close();
    await ctx2.close();
  });

  test("FUNC-DL17 @assumption Không đặt được ngày/giờ đã qua", async ({
    page,
    context,
    request,
  }) => {
    await context.clearCookies();
    await page.goto("/dat-lich");

    const todayStr = await page.locator('input[type="date"]').getAttribute("min");
    expect(todayStr).toBeTruthy();

    // Kiểm tra server chặn đặt ngày quá khứ
    const svc = { id: "any" };
    const pastRes = await request.post("/api/bookings", {
      data: {
        forceGuest: true,
        guestName: "Khách Quá Khứ",
        guestPhone: "0909123456",
        bookingDate: "2020-01-01",
        startTime: "09:00",
        pets: [{ guestPetName: "OldPet", guestPetSpecies: "DOG", serviceIds: [svc.id] }],
      },
    });
    expect(pastRes.ok()).toBe(false);
    expect(pastRes.status()).toBeGreaterThanOrEqual(400);
    expect(pastRes.status()).toBeLessThan(500);
  });

  test("FUNC-DL18 @assumption Kiểm tra trường bắt buộc", async ({
    page,
    context,
    request,
    futureDate,
  }) => {
    await context.clearCookies();
    await page.goto("/dat-lich");

    // Chưa chọn khung giờ -> bấm gửi
    await page.getByPlaceholder("VD: Nguyễn Văn A").fill("Khách Thiếu Giờ");
    await page.getByPlaceholder("VD: 0909888777").fill("0909111222");
    await page.getByPlaceholder("VD: Cà Phê").fill("Bi");
    await page.getByRole("button", { name: /Xác nhận Đặt lịch ngay/i }).click();
    await expect(page.getByText(/Vui lòng chọn một khung giờ còn trống/i)).toBeVisible();

    // Kiểm tra API khi thiếu tên/SĐT khách vãng lai
    const apiRes = await request.post("/api/bookings", {
      data: {
        forceGuest: true,
        guestName: "",
        guestPhone: "",
        bookingDate: futureDate,
        startTime: "09:00",
        pets: [{ guestPetName: "Bi", guestPetSpecies: "DOG", serviceIds: ["x"] }],
      },
    });
    expect(apiRes.status()).toBe(400);
  });

  test("FUNC-DL19 @assumption Kiểm tra số điện thoại", async ({
    page,
    context,
    request,
    prisma,
    futureDate,
  }) => {
    await context.clearCookies();
    const svc = await prisma.service.findFirst({ where: { isActive: true } });

    const invalidPhones = ["abc", "123", "000"];
    for (const badPhone of invalidPhones) {
      const res = await request.post("/api/bookings", {
        data: {
          forceGuest: true,
          guestName: "Khách SĐT Lỗi",
          guestPhone: badPhone,
          bookingDate: futureDate,
          startTime: "18:00",
          pets: [{ guestPetName: "Rex", guestPetSpecies: "DOG", serviceIds: [svc!.id] }],
        },
      });
      expect(res.status(), `Phone "${badPhone}" should be rejected`).toBe(400);
    }

    await page.goto("/dat-lich");
    await expect(page.locator('input[type="tel"]')).toBeVisible();
  });

  test("FUNC-DL20 Lưu đúng tiếng Việt có dấu", async ({
    page,
    context,
    prisma,
    futureDate,
  }) => {
    await context.clearCookies();
    const vnName = "Nguyễn Đặng Hoàng Uyên Phương";
    const vnPet = "Cún Bông Xù Đáng Yêu";
    const vnNote = "Bé dị ứng thuốc kháng sinh nhóm β-lactam, cần khám nhẹ nhàng.";

    await page.goto("/dat-lich");
    await page.getByPlaceholder("VD: Nguyễn Văn A").fill(vnName);
    await page.getByPlaceholder("VD: 0909888777").fill("0933444555");
    await page.getByPlaceholder("VD: Cà Phê").fill(vnPet);
    await page.locator('input[type="date"]').fill(futureDate);
    await page.getByRole("button", { name: "14:00", exact: true }).click();
    await page.locator("textarea").fill(vnNote);
    await page.getByRole("button", { name: /Xác nhận Đặt lịch ngay/i }).click();

    await expect(page.getByText(/Đặt lịch thành công!/i)).toBeVisible();
    const codeText = await page.locator("span.font-mono").first().innerText();

    const dbBooking = await prisma.booking.findUnique({
      where: { bookingCode: codeText },
      include: { pets: true },
    });
    expect(dbBooking?.guestName).toBe(vnName);
    expect(dbBooking?.notes).toBe(vnNote);
    expect(dbBooking?.pets[0].guestPetName).toBe(vnPet);
  });

  test("FUNC-DL21 @assumption Bấm đúp nút gửi", async ({
    page,
    context,
    prisma,
    futureDate,
  }) => {
    await context.clearCookies();
    await page.goto("/dat-lich");

    await page.getByPlaceholder("VD: Nguyễn Văn A").fill("Khách Double Click");
    await page.getByPlaceholder("VD: 0909888777").fill("0944555666");
    await page.getByPlaceholder("VD: Cà Phê").fill("Bắp");
    await page.locator('input[type="date"]').fill(futureDate);
    await page.getByRole("button", { name: "14:00", exact: true }).click();

    await page.getByRole("button", { name: /Xác nhận Đặt lịch ngay/i }).dblclick();
    await expect(page.getByText(/Đặt lịch thành công!/i)).toBeVisible();

    const created = await prisma.booking.findMany({
      where: { guestPhone: "0944555666", bookingDate: futureDate },
    });
    expect(created).toHaveLength(1);
  });

  test("FUNC-DL22 Lịch hẹn hiện trên bảng của lễ tân", async ({ browser }) => {
    // 1. Context Khách đặt lịch vào ngày hôm nay (để hiện ngay trên bảng điều phối hôm nay của Lễ tân)
    const guestCtx = await browser.newContext();
    const guestPage = await guestCtx.newPage();
    await guestPage.goto("/dat-lich");

    await guestPage.getByPlaceholder("VD: Nguyễn Văn A").fill("Khách Đồng Bộ Lễ Tân");
    await guestPage.getByPlaceholder("VD: 0909888777").fill("0955666777");
    await guestPage.getByPlaceholder("VD: Cà Phê").fill("Sữa Tươi");

    const firstAvailableSlot = guestPage
      .locator("div.grid.grid-cols-6 button:not([disabled])")
      .first();
    await firstAvailableSlot.click();
    await guestPage.getByRole("button", { name: /Xác nhận Đặt lịch ngay/i }).click();
    await expect(guestPage.getByText(/Đặt lịch thành công!/i)).toBeVisible();
    const codeText = await guestPage.locator("span.font-mono").first().innerText();

    // 2. Context Lễ tân mở /le-tan và thấy ngay mã đặt lịch vừa tạo
    const recepCtx = await browser.newContext({
      storageState: TEST_ACCOUNTS.RECEPTIONIST.storageStatePath,
    });
    const recepPage = await recepCtx.newPage();
    await recepPage.goto("/le-tan");
    await expect(recepPage.getByText(codeText)).toBeVisible();
    await expect(recepPage.getByText("Khách Đồng Bộ Lễ Tân")).toBeVisible();

    await guestCtx.close();
    await recepCtx.close();
  });

  test("FUNC-DL23 @assumption Không chọn dịch vụ nào", async ({ page, context }) => {
    await context.clearCookies();
    await page.goto("/dat-lich");

    // Bỏ tick dịch vụ mặc định
    await page.getByRole("button", { name: /Khám lâm sàng tổng quát/i }).click();
    await page.getByPlaceholder("VD: Nguyễn Văn A").fill("Khách Không Dịch Vụ");
    await page.getByPlaceholder("VD: 0909888777").fill("0966777888");
    await page.getByPlaceholder("VD: Cà Phê").fill("Tôm");

    const firstSlot = page.locator("div.grid.grid-cols-6 button:not([disabled])").first();
    await firstSlot.click();
    await page.getByRole("button", { name: /Xác nhận Đặt lịch ngay/i }).click();

    await expect(page.getByText(/Mỗi thú cưng cần chọn ít nhất 1 dịch vụ/i)).toBeVisible();
  });

  test("FUNC-DL24 Xem trước giá/tổng", async ({ page, context }) => {
    await context.clearCookies();
    await page.goto("/dat-lich");

    // Mặc định 1 dịch vụ Khám lâm sàng tổng quát (30p) = 150.000 ₫
    await expect(page.getByText("30 phút (1 ô liên tiếp)")).toBeVisible();
    await expect(page.getByText(/150\.000/)).toBeVisible();

    // Chọn thêm Siêu âm ổ bụng (45p, 350.000 ₫) -> tổng 75p -> khóa 90p (3 ô), tạm tính 500.000 ₫
    await page.getByRole("button", { name: /Siêu âm ổ bụng chuyên sâu/i }).click();
    await expect(page.getByText("90 phút (3 ô liên tiếp)")).toBeVisible();
    await expect(page.getByText(/500\.000/)).toBeVisible();
  });
});