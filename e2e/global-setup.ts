import fs from "fs";
import { request, type FullConfig } from "@playwright/test";
import { AUTH_DIR, TEST_ACCOUNTS, type TestRole } from "./helpers/auth";
import { assertTestDatabase, getTestPrisma, resetAndSeedTestDb } from "./helpers/db";

const ROLES_TO_SEED: TestRole[] = [
  "CUSTOMER",
  "CUSTOMER2",
  "RECEPTIONIST",
  "DOCTOR1",
  "DOCTOR2",
  "DOCTOR3",
  "MANAGER",
];

export default async function globalSetup(config: FullConfig) {
  console.log("[globalSetup] Starting...");
  assertTestDatabase();
  await resetAndSeedTestDb();
  console.log("[globalSetup] Seeded test DB.");
  await getTestPrisma().$disconnect();

  fs.mkdirSync(AUTH_DIR, { recursive: true });

  const baseURL = config.projects[0]?.use?.baseURL || "http://127.0.0.1:3105";

  for (const role of ROLES_TO_SEED) {
    console.log(`[globalSetup] Logging in ${role}...`);
    const acc = TEST_ACCOUNTS[role];
    const apiContext = await request.newContext({ baseURL });
    const res = await apiContext.post("/api/auth/login", {
      data: { email: acc.email, password: acc.password },
    });
    if (!res.ok()) {
      const text = await res.text();
      throw new Error(`Global setup login failed for ${role} (${acc.email}): ${res.status()} ${text}`);
    }
    await apiContext.storageState({ path: acc.storageStatePath });
    await apiContext.dispose();
  }
  console.log("[globalSetup] Done!");
}
