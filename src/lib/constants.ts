export const TransactionType = {
  SIGNUP_BONUS: "SIGNUP_BONUS",
  FIX_IMAGE: "FIX_IMAGE",
  REFUND: "REFUND",
  SUBSCRIPTION: "SUBSCRIPTION",
  TOPUP: "TOPUP",
} as const;

export type TransactionType =
  (typeof TransactionType)[keyof typeof TransactionType];

export const ImageStatus = {
  PROCESSING: "PROCESSING",
  COMPLETED: "COMPLETED",
  FAILED: "FAILED",
} as const;

export type ImageStatus = (typeof ImageStatus)[keyof typeof ImageStatus];

export const RecordType = {
  CHECK: "CHECK",
  FIX: "FIX",
} as const;

export type RecordType = (typeof RecordType)[keyof typeof RecordType];

export const BatchStatus = {
  PENDING: "PENDING",
  PROCESSING: "PROCESSING",
  COMPLETED: "COMPLETED",
  FAILED: "FAILED",
} as const;

export type BatchStatus = (typeof BatchStatus)[keyof typeof BatchStatus];

export const BatchMode = {
  CHECK: "check",
  FIX_AMAZON: "fix_amazon",
  FIX_MULTI: "fix_multi",
} as const;

export type BatchMode = (typeof BatchMode)[keyof typeof BatchMode];

export const PaymentStatus = {
  PENDING: "PENDING",
  COMPLETED: "COMPLETED",
  FAILED: "FAILED",
} as const;

export type PaymentStatus = (typeof PaymentStatus)[keyof typeof PaymentStatus];

export const CreditPackage = {
  CREDITS_100: "CREDITS_100",
  CREDITS_500: "CREDITS_500",
  PRO_MONTHLY: "PRO_MONTHLY",
  SKU_AUDIT_500: "SKU_AUDIT_500",
  BUSINESS_MONTHLY: "BUSINESS_MONTHLY",
} as const;

export type CreditPackage = (typeof CreditPackage)[keyof typeof CreditPackage];
