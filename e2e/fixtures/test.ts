import { test as base, expect, type Page } from "@playwright/test";
import { TEST_ACCOUNTS, type TestRole } from "../helpers/auth";
import { getTestPrisma, resetAndSeedTestDb, getOtpFromDb, getFixedFutureDateStr } from "../helpers/db";

type AnimoraFixtures = {
  loginAs: (role: TestRole, targetPage?: Page) => Promise<void>;
  prisma: ReturnType<typeof getTestPrisma>;
  resetDb: () => Promise<Awaited<ReturnType<typeof resetAndSeedTestDb>>>;
  getOtp: (email: string) => Promise<string | null>;
  futureDate: string;
};

export const test = base.extend<AnimoraFixtures>({
  loginAs: async ({ page, baseURL }, use) => {
    const fn = async (role: TestRole, targetPage: Page = page) => {
      const acc = TEST_ACCOUNTS[role];
      const url = baseURL || "http://127.0.0.1:3105";
      const res = await targetPage.request.post(`${url}/api/auth/login`, {
        data: { email: acc.email, password: acc.password },
      });
      if (!res.ok()) {
        throw new Error(`loginAs(${role}) failed: ${res.status()} ${await res.text()}`);
      }
    };
    await use(fn);
  },

  prisma: async ({}, use) => {
    const client = getTestPrisma();
    await use(client);
  },

  resetDb: async ({}, use) => {
    await use(resetAndSeedTestDb);
  },

  getOtp: async ({}, use) => {
    await use(getOtpFromDb);
  },

  futureDate: async ({}, use) => {
    await use(getFixedFutureDateStr(5));
  },
});

export { expect };
