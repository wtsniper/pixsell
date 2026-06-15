import type Stripe from "stripe";
import { PaymentStatus, CreditPackage } from "@/lib/constants";
import { getPackage, grantCreditsForPackage } from "@/lib/stripe";
import { Plan } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";

function subscriptionIdFrom(
  value: string | Stripe.Subscription | null | undefined
): string | null {
  if (!value) return null;
  return typeof value === "string" ? value : value.id;
}

function customerIdFrom(
  value: string | Stripe.Customer | Stripe.DeletedCustomer | null | undefined
): string | null {
  if (!value || typeof value === "object" && "deleted" in value) return null;
  return typeof value === "string" ? value : value.id;
}

export async function handleCheckoutSessionCompleted(
  session: Stripe.Checkout.Session
): Promise<void> {
  const userId = session.metadata?.userId;
  const packageType = session.metadata?.packageType;
  const orderId = session.metadata?.orderId;

  if (!userId || !packageType) return;

  const existing = orderId
    ? await prisma.paymentOrder.findUnique({ where: { id: orderId } })
    : await prisma.paymentOrder.findUnique({
        where: { stripeSessionId: session.id },
      });

  if (existing?.status === PaymentStatus.COMPLETED) return;

  const pkg = getPackage(packageType);
  if (!pkg) return;

  const creditsGranted = await grantCreditsForPackage(userId, pkg);
  const subscriptionId = subscriptionIdFrom(session.subscription);
  const customerId = customerIdFrom(session.customer);

  if (subscriptionId || customerId) {
    await prisma.userEntitlement.upsert({
      where: { userId },
      create: {
        userId,
        stripeSubscriptionId: subscriptionId,
        stripeCustomerId: customerId,
      },
      update: {
        stripeSubscriptionId: subscriptionId ?? undefined,
        stripeCustomerId: customerId ?? undefined,
      },
    });
  }

  if (existing) {
    await prisma.paymentOrder.update({
      where: { id: existing.id },
      data: {
        status: PaymentStatus.COMPLETED,
        creditsGranted,
        stripeSessionId: session.id,
        stripeSubscriptionId: subscriptionId,
        completedAt: new Date(),
      },
    });
  } else {
    await prisma.paymentOrder.create({
      data: {
        userId,
        stripeSessionId: session.id,
        stripeSubscriptionId: subscriptionId,
        packageType,
        amountCents: session.amount_total ?? pkg.priceCny * 100,
        creditsGranted,
        status: PaymentStatus.COMPLETED,
        completedAt: new Date(),
      },
    });
  }
}

function invoiceSubscriptionId(invoice: Stripe.Invoice): string | null {
  const legacy = invoice as Stripe.Invoice & {
    subscription?: string | Stripe.Subscription | null;
  };
  if (legacy.subscription) {
    return subscriptionIdFrom(legacy.subscription);
  }
  const fromParent = invoice.parent?.subscription_details?.subscription;
  if (typeof fromParent === "string") return fromParent;
  return null;
}

export async function handleInvoicePaid(invoice: Stripe.Invoice): Promise<void> {
  if (invoice.billing_reason !== "subscription_cycle") return;

  const subscriptionId = invoiceSubscriptionId(invoice);
  if (!subscriptionId) return;

  const existing = invoice.id
    ? await prisma.paymentOrder.findUnique({
        where: { stripeInvoiceId: invoice.id },
      })
    : null;
  if (existing?.status === PaymentStatus.COMPLETED) return;

  const ent = await prisma.userEntitlement.findFirst({
    where: { stripeSubscriptionId: subscriptionId },
  });
  if (!ent) return;

  const packageType =
    ent.plan === Plan.BUSINESS
      ? CreditPackage.BUSINESS_MONTHLY
      : ent.plan === Plan.PRO
        ? CreditPackage.PRO_MONTHLY
        : null;
  if (!packageType) return;

  const pkg = getPackage(packageType);
  if (!pkg) return;

  const creditsGranted = await grantCreditsForPackage(ent.userId, pkg);

  await prisma.userEntitlement.update({
    where: { userId: ent.userId },
    data: {
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    },
  });

  await prisma.paymentOrder.create({
    data: {
      userId: ent.userId,
      stripeInvoiceId: invoice.id,
      stripeSubscriptionId: subscriptionId,
      packageType,
      amountCents: invoice.amount_paid ?? pkg.priceCny * 100,
      creditsGranted,
      status: PaymentStatus.COMPLETED,
      completedAt: new Date(),
    },
  });
}

export async function handleSubscriptionDeleted(
  subscription: Stripe.Subscription
): Promise<void> {
  const ent = await prisma.userEntitlement.findFirst({
    where: { stripeSubscriptionId: subscription.id },
  });
  if (!ent) return;

  await prisma.userEntitlement.update({
    where: { userId: ent.userId },
    data: {
      plan: Plan.FREE,
      apiEnabled: false,
      appealPackEnabled: false,
      expiresAt: null,
      stripeSubscriptionId: null,
    },
  });
}
