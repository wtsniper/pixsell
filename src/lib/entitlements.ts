import { prisma } from "@/lib/prisma";
import { CreditPackage } from "@/lib/constants";
import type { CreditPackageInfo } from "@/lib/stripe/packages";

export const Plan = {
  FREE: "FREE",
  PRO: "PRO",
  BUSINESS: "BUSINESS",
} as const;

export async function ensureEntitlement(userId: string) {
  return prisma.userEntitlement.upsert({
    where: { userId },
    create: { userId },
    update: {},
  });
}

export async function applyPackageEntitlements(userId: string, pkg: CreditPackageInfo) {
  const ent = await ensureEntitlement(userId);
  const data: {
    plan?: string;
    skuAuditRemaining?: { increment: number };
    apiEnabled?: boolean;
    appealPackEnabled?: boolean;
    expiresAt?: Date;
  } = {};

  switch (pkg.type) {
    case CreditPackage.PRO_MONTHLY:
      data.plan = Plan.PRO;
      data.appealPackEnabled = true;
      data.expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
      break;
    case CreditPackage.BUSINESS_MONTHLY:
      data.plan = Plan.BUSINESS;
      data.apiEnabled = true;
      data.appealPackEnabled = true;
      data.expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
      break;
    case CreditPackage.SKU_AUDIT_500:
      data.skuAuditRemaining = { increment: 500 };
      break;
    default:
      break;
  }

  if (Object.keys(data).length === 0) return ent;

  return prisma.userEntitlement.update({
    where: { userId },
    data,
  });
}

export async function canUseSkuAudit(userId: string, count: number): Promise<boolean> {
  const ent = await ensureEntitlement(userId);
  if (ent.plan === Plan.BUSINESS) return true;
  return ent.skuAuditRemaining >= count;
}

export async function consumeSkuAudit(userId: string, count: number) {
  const ent = await ensureEntitlement(userId);
  if (ent.plan === Plan.BUSINESS) return ent;
  if (ent.skuAuditRemaining < count) {
    throw new Error("SKU_AUDIT_EXHAUSTED");
  }
  return prisma.userEntitlement.update({
    where: { userId },
    data: { skuAuditRemaining: { decrement: count } },
  });
}

export async function hasAppealPackAccess(userId: string): Promise<boolean> {
  const ent = await ensureEntitlement(userId);
  if (ent.appealPackEnabled) {
    if (!ent.expiresAt || ent.expiresAt > new Date()) return true;
  }
  return ent.plan === Plan.BUSINESS;
}

export async function hasApiAccess(userId: string): Promise<boolean> {
  const ent = await ensureEntitlement(userId);
  if (ent.apiEnabled && (!ent.expiresAt || ent.expiresAt > new Date())) return true;
  return ent.plan === Plan.BUSINESS;
}
