import fs from "fs";
import path from "path";
import { PrismaClient } from "../../node_modules/.prisma/client-animora";
import bcrypt from "bcryptjs";
import { TEST_ACCOUNTS } from "./auth";

export function loadTestEnv(): void {
  const envPath = path.resolve(process.cwd(), ".env.test");
  if (!fs.existsSync(envPath)) {
    throw new Error(`Không tìm thấy file .env.test tại ${envPath}`);
  }
  const content = fs.readFileSync(envPath, "utf-8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (key === "DATABASE_URL" || !process.env[key]) {
      process.env[key] = val;
    }
  }
}

export function assertTestDatabase(): string {
  loadTestEnv();
  const dbUrl = process.env.DATABASE_URL || "";
  if (!dbUrl.includes("test.db") || dbUrl.includes("dev.db") || dbUrl.includes("prod")) {
    throw new Error(
      `[SAFETY BLOCK] Từ chối thao tác DB vì DATABASE_URL không phải DB test: "${dbUrl}"`
    );
  }
  return dbUrl;
}

let _testPrisma: PrismaClient | null = null;

export function getTestPrisma(): PrismaClient {
  const dbUrl = assertTestDatabase();
  if (!_testPrisma) {
    _testPrisma = new PrismaClient({
      datasources: { db: { url: dbUrl } },
    });
  }
  return _testPrisma;
}

function addDays(base: Date, days: number): Date {
  return new Date(base.getTime() + days * 24 * 60 * 60 * 1000);
}

function formatDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatTimeStr(d: Date): string {
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

/**
 * Lấy ngày tương lai cố định cho các test đặt lịch (luôn là +5 ngày tính từ hôm nay)
 */
export function getFixedFutureDateStr(daysAhead = 5): string {
  return formatDateStr(addDays(new Date(), daysAhead));
}

export async function getOtpFromDb(email: string): Promise<string | null> {
  const prisma = getTestPrisma();
  const otp = await prisma.otpCode.findFirst({
    where: { email: email.toLowerCase(), used: false },
    orderBy: { createdAt: "desc" },
  });
  return otp?.code ?? null;
}

/**
 * Xóa sạch toàn bộ dữ liệu trên DB test và seed lại đúng "Danh sách dữ liệu test" ở sheet Cài đặt.
 */
export async function resetAndSeedTestDb() {
  assertTestDatabase();
  const prisma = getTestPrisma();
  const now = new Date();
  const todayStr = formatDateStr(now);
  const futureDateStr = getFixedFutureDateStr(5);
  const leaveNormalDateStr = getFixedFutureDateStr(3);

  // 1. Xóa theo thứ tự khóa ngoại (con -> cha)
  await prisma.invoiceAuditLog.deleteMany();
  await prisma.invoiceItem.deleteMany();
  await prisma.invoice.deleteMany();
  await prisma.notificationLog.deleteMany();
  await prisma.emailLog.deleteMany();
  await prisma.medicalRecordAddendum.deleteMany();
  await prisma.medicalRecord.deleteMany();
  await prisma.bookingPetService.deleteMany();
  await prisma.bookingPet.deleteMany();
  await prisma.booking.deleteMany();
  await prisma.stockTransaction.deleteMany();
  await prisma.internalUsageSlip.deleteMany();
  await prisma.disposalSlip.deleteMany();
  await prisma.inventoryBatch.deleteMany();
  await prisma.doctorLeave.deleteMany();
  await prisma.workSchedule.deleteMany();
  await prisma.pet.deleteMany();
  await prisma.otpCode.deleteMany();
  await prisma.promotion.deleteMany();
  await prisma.product.deleteMany();
  await prisma.service.deleteMany();
  await prisma.clinicSettings.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await bcrypt.hash("Test@1234", 10);

  // 2. Tài khoản test (7 vai trò + 1 nhân viên vô hiệu hóa)
  const manager = await prisma.user.create({
    data: {
      email: TEST_ACCOUNTS.MANAGER.email,
      passwordHash,
      fullName: TEST_ACCOUNTS.MANAGER.fullName,
      phone: "02838902468",
      role: "MANAGER",
      isActive: true,
      emailVerified: true,
      title: "Quản lý Phòng khám",
    },
  });

  const receptionist = await prisma.user.create({
    data: {
      email: TEST_ACCOUNTS.RECEPTIONIST.email,
      passwordHash,
      fullName: TEST_ACCOUNTS.RECEPTIONIST.fullName,
      phone: "0903111222",
      role: "RECEPTIONIST",
      isActive: true,
      emailVerified: true,
    },
  });

  const doctor1 = await prisma.user.create({
    data: {
      email: TEST_ACCOUNTS.DOCTOR1.email,
      passwordHash,
      fullName: TEST_ACCOUNTS.DOCTOR1.fullName,
      phone: "0912345601",
      role: "DOCTOR",
      isActive: true,
      emailVerified: true,
      title: "Bác sĩ CKI Nội khoa",
      specialty: "Nội khoa & Chẩn đoán hình ảnh",
      experienceYears: 8,
      bio: "Bác sĩ chuyên khoa nội thú nhỏ, hơn 8 năm kinh nghiệm.",
      workStatus: "AVAILABLE",
      avatarUrl: "/images/doctor-1.jpg",
    },
  });

  const doctor2 = await prisma.user.create({
    data: {
      email: TEST_ACCOUNTS.DOCTOR2.email,
      passwordHash,
      fullName: TEST_ACCOUNTS.DOCTOR2.fullName,
      phone: "0912345602",
      role: "DOCTOR",
      isActive: true,
      emailVerified: true,
      title: "Thạc sĩ Bác sĩ Ngoại khoa",
      specialty: "Phẫu thuật & Da liễu",
      experienceYears: 6,
      bio: "Chuyên gia phẫu thuật mô mềm và điều trị da liễu.",
      workStatus: "AVAILABLE",
      avatarUrl: "/images/doctor-2.jpg",
    },
  });

  const doctor3 = await prisma.user.create({
    data: {
      email: TEST_ACCOUNTS.DOCTOR3.email,
      passwordHash,
      fullName: TEST_ACCOUNTS.DOCTOR3.fullName,
      phone: "0912345603",
      role: "DOCTOR",
      isActive: true,
      emailVerified: true,
      title: "Bác sĩ Thú y & Spa",
      specialty: "Tiêm phòng & Grooming Y khoa",
      experienceYears: 4,
      bio: "Chăm sóc tiêm phòng định kỳ và spa trị liệu da.",
      workStatus: "AVAILABLE",
      avatarUrl: "/images/doctor-3.jpg",
    },
  });

  await prisma.user.create({
    data: {
      email: TEST_ACCOUNTS.INACTIVE_STAFF.email,
      passwordHash,
      fullName: TEST_ACCOUNTS.INACTIVE_STAFF.fullName,
      phone: "0909999888",
      role: "RECEPTIONIST",
      isActive: false,
      emailVerified: true,
    },
  });

  const customerA = await prisma.user.create({
    data: {
      email: TEST_ACCOUNTS.CUSTOMER.email,
      passwordHash,
      fullName: TEST_ACCOUNTS.CUSTOMER.fullName,
      phone: "0901111222",
      address: "12 Lê Lợi, Q.1, TP.HCM",
      role: "CUSTOMER",
      isActive: true,
      emailVerified: true,
    },
  });

  const customerB = await prisma.user.create({
    data: {
      email: TEST_ACCOUNTS.CUSTOMER2.email,
      passwordHash,
      fullName: TEST_ACCOUNTS.CUSTOMER2.fullName,
      phone: "0902222333",
      address: "45 Pasteur, Q.3, TP.HCM",
      role: "CUSTOMER",
      isActive: true,
      emailVerified: true,
    },
  });

  // 3. Lịch tuần cho 3 bác sĩ (đủ 7 ngày, ca sáng + ca chiều)
  for (const doc of [doctor1, doctor2, doctor3]) {
    for (let day = 0; day <= 6; day++) {
      await prisma.workSchedule.create({
        data: {
          doctorId: doc.id,
          dayOfWeek: day,
          morningShift: true,
          afternoonShift: true,
        },
      });
    }
  }

  // 4. Thú cưng: Customer A có 1 DOG, 1 CAT, 1 DECEASED; Customer B có 1 DOG
  const petDogA = await prisma.pet.create({
    data: {
      ownerId: customerA.id,
      name: "Bông (Chó Poodle)",
      species: "DOG",
      breed: "Toy Poodle",
      birthDate: new Date("2022-03-10"),
      gender: "MALE",
      isNeutered: true,
      coatDescription: "Lông xoăn màu kem",
      microchipCode: "985141000000001",
      allergies: "Dị ứng thịt gà",
      vaccinationHistory: "Đủ 7 bệnh 2025",
      dewormingHistory: "Định kỳ 3 tháng",
      status: "ALIVE",
    },
  });

  const petCatA = await prisma.pet.create({
    data: {
      ownerId: customerA.id,
      name: "Mimi (Mèo Anh)",
      species: "CAT",
      breed: "British Shorthair",
      birthDate: new Date("2023-07-20"),
      gender: "FEMALE",
      isNeutered: false,
      coatDescription: "Xám xanh",
      microchipCode: "985141000000002",
      allergies: "Không",
      vaccinationHistory: "4 bệnh core",
      status: "ALIVE",
    },
  });

  const petDeceasedA = await prisma.pet.create({
    data: {
      ownerId: customerA.id,
      name: "Mun (Đã mất)",
      species: "CAT",
      breed: "Mèo ta",
      birthDate: new Date("2018-01-01"),
      gender: "MALE",
      isNeutered: true,
      status: "DECEASED",
    },
  });

  const petDogB = await prisma.pet.create({
    data: {
      ownerId: customerB.id,
      name: "Bơ (Corgi)",
      species: "DOG",
      breed: "Pembroke Welsh Corgi",
      birthDate: new Date("2023-01-15"),
      gender: "MALE",
      status: "ALIVE",
    },
  });

  // 5. ClinicSettings (bao gồm thông tin ngân hàng cho VietQR + Google Maps)
  await prisma.clinicSettings.create({
    data: {
      id: "default",
      clinicName: "Phòng khám Thú y ANIMORA",
      tagline: "Chăm sóc bằng chuẩn y khoa — Yêu thương như người nhà",
      heroTitle: "Y khoa thú nhỏ chuẩn mực trong không gian ấm áp",
      heroSubtitle:
        "Đội ngũ bác sĩ chuyên khoa giàu kinh nghiệm, bảng giá niêm yết minh bạch và quy trình chăm sóc nhẹ nhàng.",
      address: "128 Nguyễn Thị Minh Khai, Phường Võ Thị Sáu, Quận 3, TP. Hồ Chí Minh",
      phone: "028 3890 2468",
      email: "cskh@animora.vn",
      openTime: "07:00",
      closeTime: "20:00",
      slotDurationMinutes: 30,
      lunchBreakEnabled: false,
      lunchStart: "12:00",
      lunchEnd: "13:30",
      googleMapsUrl:
        "https://www.google.com/maps/search/?api=1&query=128+Nguyen+Thi+Minh+Khai,+Quan+3,+Ho+Chi+Minh",
      googleMapsEmbedUrl:
        "https://maps.google.com/maps?q=128%20Nguyen%20Thi%20Minh%20Khai%2C%20Quan%203%2C%20Ho%20Chi%20Minh&t=&z=16&ie=UTF8&iwloc=&output=embed",
      latitude: 10.7779,
      longitude: 106.6934,
      bankCode: "MB",
      bankAccountNumber: "08889992468",
      bankAccountName: "PHONG KHAM THU Y ANIMORA",
    },
  });

  // 6. Dịch vụ: thời lượng 30, 45, 90 phút (Y tế và Spa)
  const svcMed30 = await prisma.service.create({
    data: {
      slug: "kham-lam-sang-tong-quat",
      name: "Khám lâm sàng tổng quát (30p)",
      category: "MEDICAL",
      price: 150000,
      durationMinutes: 30,
      shortDescription: "Kiểm tra toàn diện thể trạng, nghe tim phổi, đo thân nhiệt.",
      processSteps: "Đo chỉ số sinh tồn\nThăm khám lâm sàng\nTư vấn phác đồ",
      isActive: true,
      sortOrder: 1,
    },
  });

  const svcMed45 = await prisma.service.create({
    data: {
      slug: "sieu-am-o-bung-45p",
      name: "Siêu âm ổ bụng chuyên sâu (45p)",
      category: "MEDICAL",
      price: 350000,
      durationMinutes: 45,
      shortDescription: "Siêu âm kiểm tra gan, thận, bàng quang, thai kỳ.",
      processSteps: "Chuẩn bị gel ấm\nQuét đầu dò ổ bụng\nTrả kết quả chi tiết",
      isActive: true,
      sortOrder: 2,
    },
  });

  const svcSpa30 = await prisma.service.create({
    data: {
      slug: "tam-ve-sinh-co-ban-30p",
      name: "Tắm vệ sinh cơ bản (30p)",
      category: "SPA",
      price: 200000,
      durationMinutes: 30,
      shortDescription: "Tắm sữa tắm thảo dược, sấy khô và vệ sinh tai.",
      processSteps: "Chải lông gỡ rối\nTắm & massage\nSấy tạo phồng",
      isActive: true,
      sortOrder: 3,
    },
  });

  const svcSpa90 = await prisma.service.create({
    data: {
      slug: "spa-grooming-tron-goi-90p",
      name: "Spa & Cắt tỉa tạo kiểu trọn gói (90p)",
      category: "SPA",
      price: 500000,
      durationMinutes: 90,
      shortDescription: "Combo tắm dưỡng lông, cắt móng, cạo bàn chân và cắt tỉa tạo kiểu.",
      processSteps: "Tắm dưỡng chuyên sâu\nCắt mài móng\nTạo kiểu theo giống",
      isActive: true,
      sortOrder: 4,
    },
  });

  // 7. Sản phẩm & Lô kho đa dạng theo sheet Cài đặt
  // 7.1 Sản phẩm có 2 lô khác hạn dùng (SL 5 sớm hơn, SL 10 muộn hơn) -> Tổng 15
  const prodTwoBatches = await prisma.product.create({
    data: {
      slug: "khang-sinh-amox-clav",
      sku: "MED-AMOX-01",
      name: "Kháng sinh Amox-Clav 250mg",
      brand: "Zoetis",
      group: "MEDICINE",
      category: "Kháng sinh",
      targetSpecies: "BOTH",
      price: 25000,
      importUnit: "Hộp",
      retailUnit: "Viên",
      conversionRate: 10,
      stockQuantity: 15,
      imageUrl: "/images/product-care.jpg",
      shortDescription: "Kháng sinh phổ rộng điều trị nhiễm khuẩn hô hấp và da.",
      ingredients: "Amoxicillin 200mg, Clavulanic acid 50mg",
      benefits: "Hỗ trợ điều trị nhiễm khuẩn nhạy cảm ở chó mèo.",
      suitableFor: "Chó và mèo theo đơn bác sĩ.",
      usageInstructions: "Uống sau khi ăn theo chỉ định.",
      storageInstructions: "Nơi khô ráo, dưới 25°C.",
      isFeaturedOnWeb: true,
      isActive: true,
    },
  });

  await prisma.inventoryBatch.create({
    data: {
      productId: prodTwoBatches.id,
      batchNumber: "LOT-AMOX-EARLY",
      expiryDate: addDays(now, 60),
      importedPackages: 1,
      conversionRate: 10,
      initialQuantity: 5,
      remainingQuantity: 5,
      importNote: "Lô hạn sớm hơn (5 viên)",
      createdById: manager.id,
    },
  });

  await prisma.inventoryBatch.create({
    data: {
      productId: prodTwoBatches.id,
      batchNumber: "LOT-AMOX-LATE",
      expiryDate: addDays(now, 180),
      importedPackages: 1,
      conversionRate: 10,
      initialQuantity: 10,
      remainingQuantity: 10,
      importNote: "Lô hạn muộn hơn (10 viên)",
      createdById: manager.id,
    },
  });

  // 7.2 Sản phẩm có các lô hết hạn sau 29, 30, 31 ngày (tính theo ngày hiện tại)
  const prodExpiryTest = await prisma.product.create({
    data: {
      slug: "dung-dich-nho-tai-otodin",
      sku: "MED-OTO-02",
      name: "Dung dịch nhỏ tai Otodin",
      brand: "Virbac",
      group: "SHARED",
      category: "Chăm sóc tai",
      targetSpecies: "BOTH",
      price: 180000,
      importUnit: "Thùng",
      retailUnit: "Chai",
      conversionRate: 10,
      stockQuantity: 12,
      imageUrl: "/images/product-care.jpg",
      shortDescription: "Dung dịch vệ sinh tai ngừa viêm tai ngoài cho chó mèo.",
      ingredients: "Chlorhexidine, Tris-EDTA",
      benefits: "Làm sạch ráy tai và kháng khuẩn nhẹ nhàng.",
      suitableFor: "Chó và mèo mọi lứa tuổi.",
      usageInstructions: "Nhỏ 3-5 giọt mỗi bên tai.",
      storageInstructions: "Tránh ánh nắng trực tiếp.",
      isFeaturedOnWeb: true,
      isActive: true,
    },
  });

  await prisma.inventoryBatch.create({
    data: {
      productId: prodExpiryTest.id,
      batchNumber: "LOT-EXP-29D",
      expiryDate: addDays(now, 29),
      importedPackages: 1,
      conversionRate: 4,
      initialQuantity: 4,
      remainingQuantity: 4,
      importNote: "Cận date 29 ngày (cảnh báo đỏ)",
      createdById: manager.id,
    },
  });

  await prisma.inventoryBatch.create({
    data: {
      productId: prodExpiryTest.id,
      batchNumber: "LOT-EXP-30D",
      expiryDate: addDays(now, 30),
      importedPackages: 1,
      conversionRate: 4,
      initialQuantity: 4,
      remainingQuantity: 4,
      importNote: "Biên 30 ngày",
      createdById: manager.id,
    },
  });

  await prisma.inventoryBatch.create({
    data: {
      productId: prodExpiryTest.id,
      batchNumber: "LOT-EXP-31D",
      expiryDate: addDays(now, 31),
      importedPackages: 1,
      conversionRate: 4,
      initialQuantity: 4,
      remainingQuantity: 4,
      importNote: "An toàn 31 ngày",
      createdById: manager.id,
    },
  });

  // 7.3 Sản phẩm tồn 0 (test tồn kho âm)
  await prisma.product.create({
    data: {
      slug: "nho-gay-frontline-plus",
      sku: "SHOP-FRT-00",
      name: "Nhỏ gáy trị ve rận Frontline Plus (Hết hàng)",
      brand: "Boehringer Ingelheim",
      group: "SHARED",
      category: "Trị ký sinh trùng",
      targetSpecies: "DOG",
      price: 160000,
      importUnit: "Hộp",
      retailUnit: "Tuýp",
      conversionRate: 3,
      stockQuantity: 0,
      imageUrl: "/images/product-care.jpg",
      shortDescription: "Đặc trị ve, rận, bọ chét cho chó.",
      ingredients: "Fipronil, (S)-methoprene",
      benefits: "Diệt ve rận nhanh trong 24 giờ.",
      suitableFor: "Chó trên 8 tuần tuổi.",
      usageInstructions: "Nhỏ trực tiếp lên da vùng gáy.",
      storageInstructions: "Nơi thoáng mát.",
      isFeaturedOnWeb: true,
      isActive: true,
    },
  });

  // 7.4 Sản phẩm tồn 2 (test bán 3 -> tồn âm -1)
  const prodStockTwo = await prisma.product.create({
    data: {
      slug: "pate-phuc-hoi-royal-canin",
      sku: "SHOP-PATE-02",
      name: "Pate phục hồi Royal Canin Recovery",
      brand: "Royal Canin",
      group: "SHOP",
      category: "Dinh dưỡng hồi phục",
      targetSpecies: "BOTH",
      price: 75000,
      importUnit: "Lốc",
      retailUnit: "Lon",
      conversionRate: 6,
      stockQuantity: 2,
      imageUrl: "/images/product-food.jpg",
      shortDescription: "Thức ăn ướt giàu năng lượng cho chó mèo sau phẫu thuật.",
      ingredients: "Thịt gia cầm, dầu cá, khoáng chất",
      benefits: "Hỗ trợ phục hồi thể trạng nhanh.",
      suitableFor: "Chó mèo biếng ăn hoặc mới ốm dậy.",
      usageInstructions: "Cho ăn trực tiếp hoặc pha loãng bơm xi lanh.",
      storageInstructions: "Bảo quản lạnh sau khi mở nắp.",
      isFeaturedOnWeb: true,
      isActive: true,
    },
  });

  await prisma.inventoryBatch.create({
    data: {
      productId: prodStockTwo.id,
      batchNumber: "LOT-PATE-02",
      expiryDate: addDays(now, 120),
      importedPackages: 1,
      conversionRate: 2,
      initialQuantity: 2,
      remainingQuantity: 2,
      importNote: "Tồn 2 lon",
      createdById: manager.id,
    },
  });

  // 7.5 Sản phẩm Shop thường (tồn 20) & Vật tư tiêu hao
  const prodShopNormal = await prisma.product.create({
    data: {
      slug: "hat-royal-canin-indoor-2kg",
      sku: "SHOP-RC-20",
      name: "Hạt Royal Canin Indoor 2kg",
      brand: "Royal Canin",
      group: "SHOP",
      category: "Thức ăn hạt",
      targetSpecies: "CAT",
      price: 320000,
      importUnit: "Bao lớn",
      retailUnit: "Túi",
      conversionRate: 5,
      stockQuantity: 20,
      imageUrl: "/images/product-food.jpg",
      shortDescription: "Thức ăn hạt cao cấp cho mèo nuôi trong nhà.",
      ingredients: "Protein gia cầm, gạo, chất xơ thực vật",
      benefits: "Giảm mùi hôi phân và kiểm soát búi lông.",
      suitableFor: "Mèo trưởng thành từ 1–7 tuổi.",
      usageInstructions: "Cho ăn 50–70g/ngày tùy cân nặng.",
      storageInstructions: "Đóng kín túi zip sau khi lấy hạt.",
      isFeaturedOnWeb: true,
      isActive: true,
    },
  });

  await prisma.inventoryBatch.create({
    data: {
      productId: prodShopNormal.id,
      batchNumber: "LOT-RC-01",
      expiryDate: addDays(now, 240),
      importedPackages: 4,
      conversionRate: 5,
      initialQuantity: 20,
      remainingQuantity: 20,
      createdById: manager.id,
    },
  });

  const prodSupply = await prisma.product.create({
    data: {
      slug: "bom-tiem-vo-trung-3ml",
      sku: "SUP-SYR-3ML",
      name: "Bơm tiêm vô trùng 3ml",
      brand: "Vinahankook",
      group: "SUPPLY",
      category: "Vật tư tiêu hao",
      targetSpecies: "BOTH",
      price: 5000,
      importUnit: "Hộp",
      retailUnit: "Cái",
      conversionRate: 100,
      stockQuantity: 100,
      imageUrl: "/images/product-care.jpg",
      shortDescription: "Vật tư tiêu hao phòng khám.",
      ingredients: "Nhựa y tế PP",
      benefits: "Dùng 1 lần an toàn.",
      suitableFor: "Nội bộ phòng khám.",
      usageInstructions: "Xuất kho nội bộ khi sử dụng.",
      storageInstructions: "Nơi khô ráo.",
      isFeaturedOnWeb: false,
      isActive: true,
    },
  });

  await prisma.inventoryBatch.create({
    data: {
      productId: prodSupply.id,
      batchNumber: "LOT-SYR-01",
      expiryDate: addDays(now, 365),
      importedPackages: 1,
      conversionRate: 100,
      initialQuantity: 100,
      remainingQuantity: 100,
      createdById: manager.id,
    },
  });

  // 8. Khuyến mãi sự kiện & Coupon
  const promoStart = addDays(now, -10);
  const promoEnd = addDays(now, 30);

  await prisma.promotion.create({
    data: {
      code: null,
      title: "Ưu đãi Toàn phòng khám 5%",
      subtitle: "Áp dụng tất cả dịch vụ & shop",
      description: "Giảm 5% cho toàn bộ hóa đơn.",
      discountType: "PERCENT",
      discountValue: 5,
      applicableScope: "ALL",
      badgeText: "-5% ALL",
      startDate: promoStart,
      endDate: promoEnd,
      showOnLanding: true,
      isActive: true,
    },
  });

  await prisma.promotion.create({
    data: {
      code: null,
      title: "Tuần lễ Khám Y tế -20K",
      subtitle: "Dành riêng nhóm Y tế",
      description: "Giảm 20.000đ cho dịch vụ khám và thuốc.",
      discountType: "FIXED",
      discountValue: 20000,
      applicableScope: "MEDICAL",
      badgeText: "-20K Y TẾ",
      startDate: promoStart,
      endDate: promoEnd,
      showOnLanding: true,
      isActive: true,
    },
  });

  await prisma.promotion.create({
    data: {
      code: null,
      title: "Spa Cuối Tuần -15%",
      subtitle: "Chăm sóc lông da",
      description: "Giảm 15% cho dịch vụ Spa/Grooming.",
      discountType: "PERCENT",
      discountValue: 15,
      applicableScope: "SPA",
      badgeText: "-15% SPA",
      startDate: promoStart,
      endDate: promoEnd,
      showOnLanding: true,
      isActive: true,
    },
  });

  await prisma.promotion.create({
    data: {
      code: null,
      title: "Ưu đãi Mua sắm Shop -10K",
      subtitle: "Áp dụng sản phẩm quầy",
      description: "Giảm 10.000đ cho sản phẩm Shop.",
      discountType: "FIXED",
      discountValue: 10000,
      applicableScope: "SHOP",
      badgeText: "-10K SHOP",
      startDate: promoStart,
      endDate: promoEnd,
      showOnLanding: false,
      isActive: true,
    },
  });

  await prisma.promotion.create({
    data: {
      code: "COUPON10",
      title: "Mã giảm 10% thành viên",
      description: "Giảm thêm 10% trên phần còn lại.",
      discountType: "PERCENT",
      discountValue: 10,
      applicableScope: "ALL",
      startDate: promoStart,
      endDate: promoEnd,
      showOnLanding: false,
      isActive: true,
    },
  });

  await prisma.promotion.create({
    data: {
      code: "BIGFIXED",
      title: "Voucher VIP 5.000.000đ",
      description: "Coupon cố định lớn hơn hóa đơn (test sàn 0đ).",
      discountType: "FIXED",
      discountValue: 5000000,
      applicableScope: "ALL",
      startDate: promoStart,
      endDate: promoEnd,
      showOnLanding: false,
      isActive: true,
    },
  });

  await prisma.promotion.create({
    data: {
      code: "EXPIRED10",
      title: "Mã hết hạn",
      description: "Coupon đã hết hạn.",
      discountType: "PERCENT",
      discountValue: 10,
      applicableScope: "ALL",
      startDate: addDays(now, -30),
      endDate: addDays(now, -5),
      showOnLanding: false,
      isActive: true,
    },
  });

  // 9. Lịch hẹn hôm nay:
  //    - 1 lịch trễ 21+ phút (25 phút trước)
  //    - 1 lịch trễ 18 phút (< 20 phút)
  //    - 1 lịch khách vãng lai (ANM-9001)
  //    - 1 lịch thành viên (ANM-9002)
  const late25Date = new Date(now.getTime() - 25 * 60 * 1000);
  const late25DateStr = formatDateStr(late25Date);
  const late25StartStr = formatTimeStr(late25Date);
  const late25EndStr = formatTimeStr(new Date(late25Date.getTime() + 30 * 60 * 1000));

  const late18Date = new Date(now.getTime() - 18 * 60 * 1000);
  const late18DateStr = formatDateStr(late18Date);
  const late18StartStr = formatTimeStr(late18Date);
  const late18EndStr = formatTimeStr(new Date(late18Date.getTime() + 30 * 60 * 1000));

  // Lịch thành viên trễ 25 phút (đồng thời trùng ca nghỉ khẩn cấp của DOCTOR2!)
  const bookingLate25 = await prisma.booking.create({
    data: {
      bookingCode: "ANM-9002",
      isGuest: false,
      customerId: customerA.id,
      doctorId: doctor2.id,
      bookingDate: late25DateStr,
      startTime: late25StartStr,
      endTime: late25EndStr,
      totalDurationMinutes: 30,
      status: "CONFIRMED",
      notes: "Thành viên trễ > 20 phút & trùng ca nghỉ khẩn cấp Bác sĩ 2",
      pets: {
        create: [
          {
            petId: petDogA.id,
            services: {
              create: [
                {
                  serviceId: svcMed30.id,
                  serviceName: svcMed30.name,
                  serviceCategory: svcMed30.category,
                  price: svcMed30.price,
                  durationMinutes: svcMed30.durationMinutes,
                },
              ],
            },
          },
        ],
      },
    },
  });

  // Lịch khách vãng lai trễ 18 phút (chưa tới ngưỡng 20 phút)
  await prisma.booking.create({
    data: {
      bookingCode: "ANM-9001",
      isGuest: true,
      guestName: "Phạm Khách Vãng Lai",
      guestPhone: "0988777666",
      guestEmail: "guest9001@example.com",
      doctorId: doctor1.id,
      bookingDate: late18DateStr,
      startTime: late18StartStr,
      endTime: late18EndStr,
      totalDurationMinutes: 30,
      status: "CONFIRMED",
      notes: "Khách vãng lai trễ 18 phút",
      pets: {
        create: [
          {
            guestPetName: "Milu",
            guestPetSpecies: "DOG",
            guestPetBreed: "Shiba Inu",
            services: {
              create: [
                {
                  serviceId: svcSpa30.id,
                  serviceName: svcSpa30.name,
                  serviceCategory: svcSpa30.category,
                  price: svcSpa30.price,
                  durationMinutes: svcSpa30.durationMinutes,
                },
              ],
            },
          },
        ],
      },
    },
  });

  // Lịch hẹn tương lai cho khách thành viên A (phục vụ check-in / khám)
  const bookingFuture = await prisma.booking.create({
    data: {
      bookingCode: "ANM-9003",
      isGuest: false,
      customerId: customerA.id,
      doctorId: doctor1.id,
      bookingDate: futureDateStr,
      startTime: "09:00",
      endTime: "09:30",
      totalDurationMinutes: 30,
      status: "CONFIRMED",
      notes: "Lịch hẹn tương lai cố định",
      pets: {
        create: [
          {
            petId: petCatA.id,
            services: {
              create: [
                {
                  serviceId: svcMed30.id,
                  serviceName: svcMed30.name,
                  serviceCategory: svcMed30.category,
                  price: svcMed30.price,
                  durationMinutes: svcMed30.durationMinutes,
                },
              ],
            },
          },
        ],
      },
    },
  });

  // Lịch hẹn của Customer B để test IDOR
  await prisma.booking.create({
    data: {
      bookingCode: "ANM-9004",
      isGuest: false,
      customerId: customerB.id,
      doctorId: doctor1.id,
      bookingDate: futureDateStr,
      startTime: "10:00",
      endTime: "10:45",
      totalDurationMinutes: 45,
      status: "CONFIRMED",
      pets: {
        create: [
          {
            petId: petDogB.id,
            services: {
              create: [
                {
                  serviceId: svcMed45.id,
                  serviceName: svcMed45.name,
                  serviceCategory: svcMed45.category,
                  price: svcMed45.price,
                  durationMinutes: svcMed45.durationMinutes,
                },
              ],
            },
          },
        ],
      },
    },
  });

  // 10. Lịch nghỉ: 1 lần nghỉ thường (DOCTOR3) + 1 lần nghỉ khẩn cấp trùng lịch hôm nay (DOCTOR2)
  await prisma.doctorLeave.create({
    data: {
      doctorId: doctor3.id,
      leaveDate: leaveNormalDateStr,
      shift: "MORNING",
      isEmergency: false,
      reason: "Nghỉ phép cá nhân buổi sáng",
      resolvedByReceptionist: true,
    },
  });

  await prisma.doctorLeave.create({
    data: {
      doctorId: doctor2.id,
      leaveDate: todayStr,
      shift: "FULL_DAY",
      isEmergency: true,
      reason: "Bác sĩ bị ốm đột xuất (test cảnh báo đỏ Lễ tân)",
      resolvedByReceptionist: false,
    },
  });

  // 11. Bệnh án S.O.A.P:
  //     - 1 bệnh án của thú cưng DECEASED có ngày tái khám trong tương lai (test không gửi nhắc lịch)
  await prisma.medicalRecord.create({
    data: {
      recordCode: "REC-DECEASED-01",
      doctorId: doctor1.id,
      customerId: customerA.id,
      petId: petDeceasedA.id,
      subjective: "Khám định kỳ trước đây",
      objective: "Thân nhiệt 38.5",
      assessment: "Theo dõi thêm",
      plan: "Hẹn tái khám",
      followUpDate: addDays(now, 1),
      followUpNote: "Tái khám (nhưng bé đã mất)",
      status: "LOCKED",
      isLocked: true,
      lockedAt: addDays(now, -2),
    },
  });

  //     - 1 bệnh án đang ở quầy POS (SENT_TO_POS) kèm Hóa đơn PENDING
  const pendingRec = await prisma.medicalRecord.create({
    data: {
      recordCode: "REC-PENDING-01",
      doctorId: doctor1.id,
      customerId: customerA.id,
      petId: petDogA.id,
      subjective: "Bé ho nhẹ 2 ngày",
      objective: "Thân nhiệt 38.7°C, cân nặng 4.5kg",
      weightKg: "4.5",
      temperatureC: "38.7",
      heartRate: "110",
      respiratoryRate: "24",
      assessment: "Viêm đường hô hấp trên nhẹ",
      plan: "Uống kháng sinh Amox-Clav 5 ngày",
      followUpDate: addDays(now, 2),
      followUpNote: "Kiểm tra lại hô hấp",
      status: "SENT_TO_POS",
      isLocked: false,
    },
  });

  await prisma.invoice.create({
    data: {
      invoiceCode: "INV-PENDING-01",
      type: "CLINIC",
      medicalRecordId: pendingRec.id,
      customerId: customerA.id,
      petSummary: "Bông (Chó Poodle)",
      doctorId: doctor1.id,
      subtotal: 150000 + 25000 * 2,
      totalAmount: 200000,
      status: "PENDING",
      items: {
        create: [
          {
            itemType: "SERVICE",
            serviceId: svcMed30.id,
            name: svcMed30.name,
            category: "MEDICAL",
            unit: "Lần",
            quantity: 1,
            unitPrice: 150000,
            totalPrice: 150000,
            addedByRole: "DOCTOR",
          },
          {
            itemType: "MEDICINE",
            productId: prodTwoBatches.id,
            name: prodTwoBatches.name,
            category: "MEDICINE",
            unit: "Viên",
            quantity: 2,
            unitPrice: 25000,
            totalPrice: 50000,
            dosageInstruction: "Sáng 1 viên, chiều 1 viên sau ăn",
            addedByRole: "DOCTOR",
          },
        ],
      },
    },
  });

  // 12. Một hóa đơn ĐÃ THANH TOÁN (PAID) có sản phẩm Shop số lượng 3 (test trả hàng từng phần & hủy)
  // Lưu ý: Tạo batch đã trừ 3 hoặc giữ batch riêng để trả hàng không bị lỗi
  const paidShopBatch = await prisma.inventoryBatch.findFirst({
    where: { productId: prodShopNormal.id },
  });
  const paidInv = await prisma.invoice.create({
    data: {
      invoiceCode: "INV-PAID-SHOP3",
      type: "RETAIL",
      customerId: customerA.id,
      petSummary: "Mua lẻ tại quầy",
      cashierId: receptionist.id,
      subtotal: 320000 * 3,
      totalAmount: 960000,
      paymentMethod: "CASH",
      cashReceived: 1000000,
      cashChange: 40000,
      status: "PAID",
      paidAt: now,
      items: {
        create: [
          {
            itemType: "SHOP_PRODUCT",
            productId: prodShopNormal.id,
            name: prodShopNormal.name,
            category: "SHOP",
            unit: "Túi",
            quantity: 3,
            returnedQuantity: 0,
            unitPrice: 320000,
            totalPrice: 960000,
            addedByRole: "RECEPTIONIST",
          },
        ],
      },
    },
  });

  if (paidShopBatch) {
    await prisma.stockTransaction.create({
      data: {
        productId: prodShopNormal.id,
        batchId: paidShopBatch.id,
        type: "SALE_DEDUCT",
        quantityChange: -3,
        referenceId: paidInv.id,
        note: `Xuất bán theo hóa đơn ${paidInv.invoiceCode}`,
        createdById: receptionist.id,
        createdByName: receptionist.fullName,
      },
    });
  }

  return {
    todayStr,
    futureDateStr,
    bookingLate25Id: bookingLate25.id,
    bookingFutureId: bookingFuture.id,
    pendingInvoiceCode: "INV-PENDING-01",
    paidInvoiceCode: "INV-PAID-SHOP3",
  };
}
