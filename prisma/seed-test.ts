import { assertTestDatabase, getTestPrisma, resetAndSeedTestDb } from "../e2e/helpers/db";

async function main() {
  const dbUrl = assertTestDatabase();
  console.log(`🧪 Đang reset & seed dữ liệu test cô lập tại: ${dbUrl}`);
  const summary = await resetAndSeedTestDb();
  console.log("✅ Seed test DB hoàn tất:", summary);
}

main()
  .catch((err) => {
    console.error("❌ Lỗi seed test DB:", err);
    process.exit(1);
  })
  .finally(async () => {
    await getTestPrisma().$disconnect();
  });
