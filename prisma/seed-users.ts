import { PrismaClient } from ".prisma/client-animora";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const hash = await bcrypt.hash("Animora@123", 10);

  // 1. Quản lý (đã có từ db:seed, upsert để chắc chắn)
  await prisma.user.upsert({
    where: { email: "quanly@animora.vn" },
    update: { passwordHash: hash },
    create: {
      email: "quanly@animora.vn",
      passwordHash: hash,
      fullName: "Quản trị viên ANIMORA",
      phone: "028 3890 2468",
      role: "MANAGER",
      isActive: true,
      emailVerified: true,
      title: "Quản lý Phòng khám",
    },
  });

  // 2. Lễ tân
  await prisma.user.upsert({
    where: { email: "letan@animora.vn" },
    update: { passwordHash: hash },
    create: {
      email: "letan@animora.vn",
      passwordHash: hash,
      fullName: "Lễ tân ANIMORA",
      phone: "028 3890 2468",
      role: "RECEPTIONIST",
      isActive: true,
      emailVerified: true,
    },
  });

  // 3. Bác sĩ 1
  const doc1 = await prisma.user.upsert({
    where: { email: "bacsi.an@animora.vn" },
    update: { passwordHash: hash },
    create: {
      email: "bacsi.an@animora.vn",
      passwordHash: hash,
      fullName: "BS. CKI Nguyễn Văn An",
      phone: "0912345678",
      role: "DOCTOR",
      isActive: true,
      emailVerified: true,
      title: "Bác sĩ Trưởng ca Y tế",
      specialty: "Nội khoa & Chẩn đoán hình ảnh",
      experienceYears: 8,
      bio: "Tốt nghiệp Đại học Nông Lâm TP.HCM, hơn 8 năm kinh nghiệm cấp cứu và điều trị thú nhỏ.",
      workStatus: "AVAILABLE",
      avatarUrl: "/images/doctor-1.jpg",
    },
  });

  // 4. Bác sĩ 2
  const doc2 = await prisma.user.upsert({
    where: { email: "bacsi.binh@animora.vn" },
    update: { passwordHash: hash },
    create: {
      email: "bacsi.binh@animora.vn",
      passwordHash: hash,
      fullName: "ThS. BS Trần Thị Bình",
      phone: "0923456789",
      role: "DOCTOR",
      isActive: true,
      emailVerified: true,
      title: "Bác sĩ Ngoại khoa & Spa",
      specialty: "Phẫu thuật mô mềm & Da liễu",
      experienceYears: 6,
      bio: "Chuyên gia da liễu và phẫu thuật tạo hình, chăm sóc da lông chuyên sâu cho thú cưng.",
      workStatus: "AVAILABLE",
      avatarUrl: "/images/doctor-2.jpg",
    },
  });

  // 5. Khách hàng mẫu
  const cust = await prisma.user.upsert({
    where: { email: "khachhang@gmail.com" },
    update: { passwordHash: hash },
    create: {
      email: "khachhang@gmail.com",
      passwordHash: hash,
      fullName: "Nguyễn Hoàng Long",
      phone: "0901234567",
      role: "CUSTOMER",
      isActive: true,
      emailVerified: true,
    },
  });

  // Thú cưng mẫu
  const existingPet = await prisma.pet.findFirst({ where: { ownerId: cust.id } });
  if (!existingPet) {
    await prisma.pet.create({
      data: {
        ownerId: cust.id,
        name: "Mochi",
        species: "CAT",
        breed: "Mèo Anh lông ngắn",
        birthDate: new Date("2023-05-15"),
        gender: "FEMALE",
        isNeutered: true,
        coatDescription: "Màu xám xanh (Blue BSH)",
        microchipCode: "985141002345678",
        allergies: "Không ghi nhận",
        vaccinationHistory: "Đã tiêm đủ 3 mũi vắc-xin 4 bệnh core",
        dewormingHistory: "Tẩy giun định kỳ 3 tháng/lần",
        status: "ALIVE",
      },
    });
  }

  // Lịch trực cho 2 bác sĩ (tất cả 7 ngày trong tuần, 2 ca)
  for (const doc of [doc1, doc2]) {
    for (let day = 0; day <= 6; day++) {
      await prisma.workSchedule.upsert({
        where: { doctorId_dayOfWeek: { doctorId: doc.id, dayOfWeek: day } },
        update: { morningShift: true, afternoonShift: true },
        create: {
          doctorId: doc.id,
          dayOfWeek: day,
          morningShift: true,
          afternoonShift: true,
        },
      });
    }
  }

  console.log("✅ Đã khởi tạo thành công các tài khoản kiểm thử và lịch trực:");
  console.log("   - Quản lý:    quanly@animora.vn    | Mật khẩu: Animora@123");
  console.log("   - Lễ tân:     letan@animora.vn     | Mật khẩu: Animora@123");
  console.log("   - Bác sĩ 1:   bacsi.an@animora.vn  | Mật khẩu: Animora@123");
  console.log("   - Bác sĩ 2:   bacsi.binh@animora.vn | Mật khẩu: Animora@123");
  console.log("   - Khách hàng: khachhang@gmail.com  | Mật khẩu: Animora@123");
}

main()
  .catch((e) => {
    console.error("❌ Lỗi khi seed tài khoản:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
