import { TransactionType } from "@/lib/constants";
import { prisma } from "./prisma";

export function isAdminRole(role: string): boolean {
  return role === "ADMIN";
}

export const ADMIN_DISPLAY_CREDITS = 999999;
export const SIGNUP_BONUS = 10;
export const FIX_COST = 1;
export const FIX_COST_MULTI = 2;

export async function ensureUserCredits(userId: string) {
  return prisma.userCredits.upsert({
    where: { userId },
    create: { userId, balance: 0, totalEarned: 0, totalUsed: 0 },
    update: {},
  });
}

export async function grantSignupBonus(userId: string) {
  const credits = await ensureUserCredits(userId);
  if (credits.totalEarned > 0) return credits;

  return prisma.$transaction(async (tx) => {
    const updated = await tx.userCredits.update({
      where: { userId },
      data: {
        balance: { increment: SIGNUP_BONUS },
        totalEarned: { increment: SIGNUP_BONUS },
      },
    });
    await tx.creditTransaction.create({
      data: {
        userId,
        creditsId: updated.id,
        amount: SIGNUP_BONUS,
        type: TransactionType.SIGNUP_BONUS,
        description: "注册赠送积分",
      },
    });
    return updated;
  });
}

export async function isAdminUser(userId: string, roleHint?: string): Promise<boolean> {
  if (roleHint && isAdminRole(roleHint)) return true;

  const adminEmail = process.env.ADMIN_EMAIL;
  if (adminEmail) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { email: true },
    });
    if (user?.email === adminEmail) return true;
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { role: true },
    });
    return user?.role === "ADMIN";
  } catch {
    return false;
  }
}

export async function getCreditBalance(userId: string): Promise<number> {
  if (await isAdminUser(userId)) return ADMIN_DISPLAY_CREDITS;
  const credits = await ensureUserCredits(userId);
  return credits.balance;
}

export async function deductCredits(
  userId: string,
  amount: number,
  type: TransactionType,
  description: string,
  imageId?: string
) {
  if (await isAdminUser(userId)) {
    return ADMIN_DISPLAY_CREDITS;
  }

  return prisma.$transaction(async (tx) => {
    const credits = await tx.userCredits.findUnique({ where: { userId } });
    if (!credits || credits.balance < amount) {
      throw new Error("INSUFFICIENT_CREDITS");
    }

    const updated = await tx.userCredits.update({
      where: { userId },
      data: {
        balance: { decrement: amount },
        totalUsed: { increment: amount },
      },
    });

    await tx.creditTransaction.create({
      data: {
        userId,
        creditsId: updated.id,
        amount: -amount,
        type,
        description,
        imageId,
      },
    });

    return updated.balance;
  });
}

export async function refundCredits(
  userId: string,
  amount: number,
  description: string,
  imageId?: string
) {
  if (await isAdminUser(userId)) {
    return ADMIN_DISPLAY_CREDITS;
  }

  return prisma.$transaction(async (tx) => {
    const credits = await ensureUserCredits(userId);
    const updated = await tx.userCredits.update({
      where: { userId },
      data: {
        balance: { increment: amount },
        totalUsed: { decrement: amount },
      },
    });

    await tx.creditTransaction.create({
      data: {
        userId,
        creditsId: updated.id,
        amount,
        type: TransactionType.REFUND,
        description,
        imageId,
      },
    });

    return updated.balance;
  });
}
