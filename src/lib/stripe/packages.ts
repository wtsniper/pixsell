import { CreditPackage } from "@/lib/constants";

export interface CreditPackageInfo {
  type: (typeof CreditPackage)[keyof typeof CreditPackage];
  label: string;
  priceCny: number;
  priceUsd?: string;
  credits: number;
  stripePriceEnv: string;
  mode: "payment" | "subscription";
}

export const PACKAGES: CreditPackageInfo[] = [
  {
    type: CreditPackage.CREDITS_100,
    label: "100 积分包",
    priceCny: 49,
    credits: 100,
    stripePriceEnv: "STRIPE_PRICE_CREDITS_100",
    mode: "payment",
  },
  {
    type: CreditPackage.CREDITS_500,
    label: "500 积分包",
    priceCny: 199,
    credits: 500,
    stripePriceEnv: "STRIPE_PRICE_CREDITS_500",
    mode: "payment",
  },
  {
    type: CreditPackage.PRO_MONTHLY,
    label: "Pro 订阅",
    priceCny: 99,
    credits: 200,
    stripePriceEnv: "STRIPE_PRICE_PRO",
    mode: "subscription",
  },
  {
    type: CreditPackage.BUSINESS_MONTHLY,
    label: "Business 订阅",
    priceCny: 399,
    credits: 1000,
    stripePriceEnv: "STRIPE_PRICE_BUSINESS",
    mode: "subscription",
  },
  {
    type: CreditPackage.SKU_AUDIT_500,
    label: "旺季 500 SKU 审计包",
    priceCny: 199,
    credits: 0,
    stripePriceEnv: "STRIPE_PRICE_SKU_AUDIT",
    mode: "payment",
  },
];

export function getPackage(type: string): CreditPackageInfo | undefined {
  return PACKAGES.find((p) => p.type === type);
}
