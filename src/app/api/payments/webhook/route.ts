import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { PaymentStatus } from "@/lib/constants";
import { getPackage, grantCreditsForPackage } from "@/lib/stripe";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  const stripeSecret = process.env.STRIPE_SECRET_KEY;
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!stripeSecret || !webhookSecret) {
    return NextResponse.json({ error: "Webhook not configured" }, { status: 503 });
  }

  const stripe = new Stripe(stripeSecret);
  const body = await request.text();
  const sig = request.headers.get("stripe-signature");

  if (!sig) {
    return NextResponse.json({ error: "Missing signature" }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, sig, webhookSecret);
  } catch (err) {
    console.error("[stripe webhook] verify failed:", err);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const userId = session.metadata?.userId;
    const packageType = session.metadata?.packageType;
    const orderId = session.metadata?.orderId;

    if (!userId || !packageType) {
      return NextResponse.json({ received: true });
    }

    const existing = orderId
      ? await prisma.paymentOrder.findUnique({ where: { id: orderId } })
      : await prisma.paymentOrder.findUnique({
          where: { stripeSessionId: session.id },
        });

    if (existing?.status === PaymentStatus.COMPLETED) {
      return NextResponse.json({ received: true });
    }

    const pkg = getPackage(packageType);
    if (!pkg) {
      return NextResponse.json({ received: true });
    }

    const creditsGranted = await grantCreditsForPackage(userId, pkg);

    if (existing) {
      await prisma.paymentOrder.update({
        where: { id: existing.id },
        data: {
          status: PaymentStatus.COMPLETED,
          creditsGranted,
          stripeSessionId: session.id,
          completedAt: new Date(),
        },
      });
    } else {
      await prisma.paymentOrder.create({
        data: {
          userId,
          stripeSessionId: session.id,
          packageType,
          amountCents: session.amount_total ?? pkg.priceCny * 100,
          creditsGranted,
          status: PaymentStatus.COMPLETED,
          completedAt: new Date(),
        },
      });
    }
  }

  return NextResponse.json({ received: true });
}
