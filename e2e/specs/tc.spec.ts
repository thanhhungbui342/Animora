import { test, expect } from "../fixtures/test";
import { TEST_ACCOUNTS } from "../helpers/auth";

test.describe("Module TC — Tra cứu & Tự hủy lịch hẹn", () => {
  test.beforeEach(async ({ resetDb }) => {
    await resetDb();
  });

  test("GUI-TC01 Bố cục trang tra cứu", async ({ page, context }) => {
    await context.clearCookies();
    await page.goto("/tra-cuu");

    await expect(
      page.getByRole("heading", { name: /Tra cứu \/ Hủy lịch hẹn ANIMORA/i })
    ).toBeVisible();
    await expect(page.getByPlaceholder("VD: ANM-8492")).toBeVisible();
    await expect(page.getByPlaceholder("VD: 0909888777")).toBeVisible();
    await expect(page.getByRole("button", { name: /Tra cứu/i })).toBeVisible();
  });

  test("FUNC-TC01 Mã + SĐT hợp lệ", async ({ page, context }) => {
    await context.clearCookies();
    await page.goto("/tra-cuu");

    // ANM-9001 được seed với SĐT 0988777666, thú cưng Milu
    await page.getByPlaceholder("VD: ANM-8492").fill("ANM-9001");
    await page.getByPlaceholder("VD: 0909888777").fill("0988777666");
    await page.getByRole("button", { name: /Tra cứu/i }).click();

    await expect(page.getByText("ANM-9001")).toBeVisible();
    await expect(page.getByText("Phạm Khách Vãng Lai")).toBeVisible();
    await expect(page.getByText(/Milu/)).toBeVisible();
    await expect(page.getByRole("button", { name: /Hủy lịch hẹn này/i })).toBeVisible();
  });

  test("FUNC-TC02 Sai SĐT", async ({ page, context }) => {
    await context.clearCookies();
    await page.goto("/tra-cuu");

    await page.getByPlaceholder("VD: ANM-8492").fill("ANM-9001");
    await page.getByPlaceholder("VD: 0909888777").fill("0900000999");
    await page.getByRole("button", { name: /Tra cứu/i }).click();

    await expect(page.getByText(/Số điện thoại không khớp với phiếu đặt lịch/i)).toBeVisible();
    await expect(page.getByText("Phạm Khách Vãng Lai")).toHaveCount(0);
  });

  test("FUNC-TC03 Sai mã", async ({ page, context }) => {
    await context.clearCookies();
    await page.goto("/tra-cuu");

    await page.getByPlaceholder("VD: ANM-8492").fill("ANM-0000");
    await page.getByPlaceholder("VD: 0909888777").fill("0988777666");
    await page.getByRole("button", { name: /Tra cứu/i }).click();

    await expect(page.getByText(/Không tìm thấy phiếu đặt lịch với mã này/i)).toBeVisible();
  });

  test("FUNC-TC04 @assumption Để trống trường", async ({ page, context, request }) => {
    await context.clearCookies();
    await page.goto("/tra-cuu");

    await page.getByPlaceholder("VD: ANM-8492").fill("");
    await page.getByPlaceholder("VD: 0909888777").fill("");
    await page.getByRole("button", { name: /Tra cứu/i }).click();

    // Kiểm tra HTML5 required chặn submit và API cũng trả 400 nếu gọi trực tiếp
    const codeInput = page.getByPlaceholder("VD: ANM-8492");
    const isInvalid = await codeInput.evaluate((el: HTMLInputElement) => !el.checkValidity());
    expect(isInvalid).toBe(true);

    const apiRes = await request.get("/api/bookings/lookup?code=&phone=");
    expect(apiRes.status()).toBe(400);
  });

  test("FUNC-TC05 @assumption Mã viết thường / thừa khoảng trắng", async ({ page, context }) => {
    await context.clearCookies();
    await page.goto("/tra-cuu");

    await page.getByPlaceholder("VD: ANM-8492").fill("  anm-9001  ");
    await page.getByPlaceholder("VD: 0909888777").fill(" 0988 777 666 ");
    await page.getByRole("button", { name: /Tra cứu/i }).click();

    await expect(page.getByText("Phạm Khách Vãng Lai")).toBeVisible();
  });

  test("FUNC-TC06 Hủy lịch hẹn CONFIRMED", async ({ page, context, prisma }) => {
    await context.clearCookies();
    await page.goto("/tra-cuu");

    await page.getByPlaceholder("VD: ANM-8492").fill("ANM-9001");
    await page.getByPlaceholder("VD: 0909888777").fill("0988777666");
    await page.getByRole("button", { name: /Tra cứu/i }).click();

    await page.getByRole("button", { name: /Hủy lịch hẹn này/i }).click();
    await expect(page.getByText(/Đã hủy thành công lịch hẹn ANM-9001/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /Hủy lịch hẹn này/i })).toHaveCount(0);

    const updated = await prisma.booking.findUnique({ where: { bookingCode: "ANM-9001" } });
    expect(updated?.status).toBe("CANCELLED");
    expect(updated?.cancelledAt).toBeTruthy();
  });

  test("FUNC-TC07 Hủy bất cứ lúc nào trước khi khám", async ({
    page,
    context,
    prisma,
  }) => {
    await context.clearCookies();
    // ANM-9001 đang ở thời điểm đã qua 18 phút nhưng chưa vào khám (CONFIRMED) -> vẫn hủy được
    await page.goto("/tra-cuu");
    await page.getByPlaceholder("VD: ANM-8492").fill("ANM-9001");
    await page.getByPlaceholder("VD: 0909888777").fill("0988777666");
    await page.getByRole("button", { name: /Tra cứu/i }).click();

    await page.getByRole("button", { name: /Hủy lịch hẹn này/i }).click();
    await expect(page.getByText(/Đã hủy thành công lịch hẹn ANM-9001/i)).toBeVisible();

    const updated = await prisma.booking.findUnique({ where: { bookingCode: "ANM-9001" } });
    expect(updated?.status).toBe("CANCELLED");
  });

  test("FUNC-TC08 Không hủy được sau khi check-in / đang khám / hoàn tất", async ({
    page,
    context,
    prisma,
    request,
  }) => {
    await context.clearCookies();

    for (const lockedStatus of ["IN_PROGRESS", "COMPLETED"]) {
      await prisma.booking.update({
        where: { bookingCode: "ANM-9001" },
        data: { status: lockedStatus },
      });

      await page.goto("/tra-cuu");
      await page.getByPlaceholder("VD: ANM-8492").fill("ANM-9001");
      await page.getByPlaceholder("VD: 0909888777").fill("0988777666");
      await page.getByRole("button", { name: /Tra cứu/i }).click();

      await expect(page.getByRole("button", { name: /Hủy lịch hẹn này/i })).toHaveCount(0);

      // Chặn cả ở tầng API
      const cancelRes = await request.post("/api/bookings/cancel", {
        data: { bookingCode: "ANM-9001", phone: "0988777666" },
      });
      expect(cancelRes.status()).toBe(400);
    }
  });

  test("FUNC-TC09 @assumption Hủy hai lần", async ({ request, prisma }) => {
    const firstCancel = await request.post("/api/bookings/cancel", {
      data: { bookingCode: "ANM-9001", phone: "0988777666" },
    });
    expect(firstCancel.ok()).toBe(true);

    const secondCancel = await request.post("/api/bookings/cancel", {
      data: { bookingCode: "ANM-9001", phone: "0988777666" },
    });
    expect(secondCancel.ok()).toBe(true);
    const body = await secondCancel.json();
    expect(body.message).toMatch(/đã được hủy trước đó/i);

    const dbBooking = await prisma.booking.findUnique({ where: { bookingCode: "ANM-9001" } });
    expect(dbBooking?.status).toBe("CANCELLED");
  });

  test("SEC-TC01 Không đọc được lịch hẹn của khách khác", async ({ page, context }) => {
    await context.clearCookies();
    await page.goto("/tra-cuu");

    // ANM-9004 là của Customer B (SĐT 0902222333); thử dùng SĐT của Customer A (0901111222)
    await page.getByPlaceholder("VD: ANM-8492").fill("ANM-9004");
    await page.getByPlaceholder("VD: 0909888777").fill("0901111222");
    await page.getByRole("button", { name: /Tra cứu/i }).click();

    await expect(page.getByText(/Số điện thoại không khớp/i)).toBeVisible();
    await expect(page.getByText(TEST_ACCOUNTS.CUSTOMER2.fullName)).toHaveCount(0);
    await expect(page.getByText("Bơ (Corgi)")).toHaveCount(0);
  });

  test("SEC-TC02 @assumption Dò mã lịch hẹn", async ({ request }) => {
    const statuses: number[] = [];
    for (let i = 1000; i < 1015; i++) {
      const res = await request.get(`/api/bookings/lookup?code=ANM-${i}&phone=0900000000`);
      statuses.push(res.status());
      const text = await res.text();
      expect(text).not.toContain("ANM-9001");
      expect(text).not.toContain("ANM-9002");
    }
    // Kỳ vọng hệ thống giới hạn tần suất (429) khi dò mã liên tục
    expect(statuses).toContain(429);
  });
});