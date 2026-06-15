import type { CreditPackageInfo } from "@/lib/stripe/packages";

/** PayPal 收款美元价（大陆 PayPal 账户通常收 USD，约等于人民币定价） */
export function paypalAmountUsd(pkg: CreditPackageInfo): string {
  const map: Record<string, string> = {
    CREDITS_100: "6.99",
    CREDITS_500: "27.99",
    PRO_MONTHLY: "13.99",
    BUSINESS_MONTHLY: "54.99",
    SKU_AUDIT_500: "27.99",
  };
  return map[pkg.type] ?? pkg.priceUsd ?? "9.99";
}

export function isPaymentConfigured(): boolean {
  return Boolean(
    (process.env.PAYPAL_CLIENT_ID && process.env.PAYPAL_CLIENT_SECRET) ||
      process.env.STRIPE_SECRET_KEY
  );
}

export function preferPayPal(): boolean {
  return Boolean(
    process.env.PAYPAL_CLIENT_ID && process.env.PAYPAL_CLIENT_SECRET
  );
}

export function devPaymentsAllowed(): boolean {
  if (isPaymentConfigured()) return false;
  return (
    process.env.NODE_ENV === "development" ||
    process.env.ALLOW_DEV_PAYMENTS === "true"
  );
}
