import Stripe from "stripe";
import { getPackage, type CreditPackageInfo } from "./packages";
import { applyPackageEntitlements } from "@/lib/entitlements";

export { PACKAGES, getPackage, type CreditPackageInfo } from "./packages";

export function getStripe(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return null;
  return new Stripe(key);
}

export function siteBaseUrl(): string {
  const u = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3002";
  return u.replace(/\/$/, "");
}

export async function grantCreditsForPackage(
  userId: string,
  pkg: CreditPackageInfo
): Promise<number> {
  let granted = 0;

  if (pkg.credits > 0) {
    const { prisma } = await import("@/lib/prisma");
    const { TransactionType } = await import("@/lib/constants");

    granted = await prisma.$transaction(async (tx) => {
      const credits = await tx.userCredits.upsert({
        where: { userId },
        create: { userId, balance: pkg.credits, totalEarned: pkg.credits, totalUsed: 0 },
        update: {
          balance: { increment: pkg.credits },
          totalEarned: { increment: pkg.credits },
        },
      });

      await tx.creditTransaction.create({
        data: {
          userId,
          creditsId: credits.id,
          amount: pkg.credits,
          type: TransactionType.TOPUP,
          description: `购买 ${pkg.label}`,
        },
      });

      return pkg.credits;
    });
  }

  await applyPackageEntitlements(userId, pkg);
  return granted;
}
