import path from "path";
import type { Page } from "@playwright/test";

export type TestRole =
  | "CUSTOMER"
  | "CUSTOMER2"
  | "RECEPTIONIST"
  | "DOCTOR1"
  | "DOCTOR2"
  | "DOCTOR3"
  | "MANAGER"
  | "INACTIVE_STAFF";

export interface TestAccount {
  email: string;
  password: string;
  fullName: string;
  role: "CUSTOMER" | "RECEPTIONIST" | "DOCTOR" | "MANAGER";
  dashboardPath: string;
  storageStatePath: string;
}

export const AUTH_DIR = path.resolve(process.cwd(), "e2e/.auth");

export const TEST_ACCOUNTS: Record<TestRole, TestAccount> = {
  CUSTOMER: {
    email: "customer@test.animora.vn",
    password: "Test@1234",
    fullName: "Nguyễn Minh Anh (Khách A)",
    role: "CUSTOMER",
    dashboardPath: "/tai-khoan",
    storageStatePath: path.join(AUTH_DIR, "customer.json"),
  },
  CUSTOMER2: {
    email: "customer2@test.animora.vn",
    password: "Test@1234",
    fullName: "Trần Bảo Châu (Khách B)",
    role: "CUSTOMER",
    dashboardPath: "/tai-khoan",
    storageStatePath: path.join(AUTH_DIR, "customer2.json"),
  },
  RECEPTIONIST: {
    email: "receptionist@test.animora.vn",
    password: "Test@1234",
    fullName: "Lê Thị Thu Hà (Lễ tân)",
    role: "RECEPTIONIST",
    dashboardPath: "/le-tan",
    storageStatePath: path.join(AUTH_DIR, "receptionist.json"),
  },
  DOCTOR1: {
    email: "doctor1@test.animora.vn",
    password: "Test@1234",
    fullName: "BS. CKI Nguyễn Văn An",
    role: "DOCTOR",
    dashboardPath: "/bac-si",
    storageStatePath: path.join(AUTH_DIR, "doctor1.json"),
  },
  DOCTOR2: {
    email: "doctor2@test.animora.vn",
    password: "Test@1234",
    fullName: "ThS. BS Trần Thị Bình",
    role: "DOCTOR",
    dashboardPath: "/bac-si",
    storageStatePath: path.join(AUTH_DIR, "doctor2.json"),
  },
  DOCTOR3: {
    email: "doctor3@test.animora.vn",
    password: "Test@1234",
    fullName: "BS. Phạm Quốc Cường",
    role: "DOCTOR",
    dashboardPath: "/bac-si",
    storageStatePath: path.join(AUTH_DIR, "doctor3.json"),
  },
  MANAGER: {
    email: "manager@test.animora.vn",
    password: "Test@1234",
    fullName: "Quản trị viên Test",
    role: "MANAGER",
    dashboardPath: "/quan-ly",
    storageStatePath: path.join(AUTH_DIR, "manager.json"),
  },
  INACTIVE_STAFF: {
    email: "inactive@test.animora.vn",
    password: "Test@1234",
    fullName: "Nhân viên Đã Nghỉ",
    role: "RECEPTIONIST",
    dashboardPath: "/le-tan",
    storageStatePath: path.join(AUTH_DIR, "inactive.json"),
  },
};

export async function loginViaUi(page: Page, role: TestRole): Promise<void> {
  const acc = TEST_ACCOUNTS[role];
  await page.goto("/dang-nhap");
  await page.getByPlaceholder("email@example.com").fill(acc.email);
  await page.getByPlaceholder("Nhập mật khẩu của bạn").fill(acc.password);
  await page.locator("form").getByRole("button", { name: /^Đăng nhập$/i }).click();
}
