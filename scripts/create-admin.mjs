/**
 * 创建或更新 PixSell 管理员账号（无限积分，修复不扣费）
 *
 * Usage: node scripts/create-admin.mjs
 * Env:   ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME
 */
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? "admin@pixsell.local";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? "PixSell@Admin2026";
const ADMIN_NAME = process.env.ADMIN_NAME ?? "管理员";

async function main() {
  const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 12);

  const user = await prisma.user.upsert({
    where: { email: ADMIN_EMAIL },
    create: {
      email: ADMIN_EMAIL,
      name: ADMIN_NAME,
      passwordHash,
      role: "ADMIN",
    },
    update: {
      name: ADMIN_NAME,
      passwordHash,
      role: "ADMIN",
    },
  });

  await prisma.userCredits.upsert({
    where: { userId: user.id },
    create: { userId: user.id, balance: 0, totalEarned: 0, totalUsed: 0 },
    update: {},
  });

  console.log("✅ 管理员账号已就绪");
  console.log("   邮箱:", ADMIN_EMAIL);
  console.log("   密码:", ADMIN_PASSWORD);
  console.log("   积分: 无限（ADMIN 角色，修复不扣费）");
  console.log("   登录: http://localhost:3000/login");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
