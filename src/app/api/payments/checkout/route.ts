import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { PaymentStatus } from "@/lib/constants";
import {
  getPackage,
  getStripe,
  siteBaseUrl,
  grantCreditsForPackage,
} from "@/lib/stripe";
import { createPayPalOrder } from "@/lib/paypal";
import { devPaymentsAllowed, preferPayPal, paypalAmountUsd } from "@/lib/payments/provider";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  const session = await requireAuth(request);
  if (session instanceof NextResponse) return session;

  try {
    const { packageType } = await request.json();
    const pkg = getPackage(packageType);
    if (!pkg) {
      return NextResponse.json({ error: "无效套餐" }, { status: 400 });
    }

    if (devPaymentsAllowed()) {
      const credits = await grantCreditsForPackage(session.id, pkg);
      await prisma.paymentOrder.create({
        data: {
          userId: session.id,
          packageType: pkg.type,
          amountCents: pkg.priceCny * 100,
          creditsGranted: credits,
          status: PaymentStatus.COMPLETED,
          paymentProvider: "dev",
          completedAt: new Date(),
        },
      });

      return NextResponse.json({
        success: true,
        devMode: true,
        creditsGranted: credits,
        message: `开发模式：已开通 ${pkg.label}`,
      });
    }

    const base = siteBaseUrl();

    if (preferPayPal()) {
      const order = await prisma.paymentOrder.create({
        data: {
          userId: session.id,
          packageType: pkg.type,
          amountCents: Math.round(parseFloat(paypalAmountUsd(pkg)) * 100),
          creditsGranted: 0,
          status: PaymentStatus.PENDING,
          paymentProvider: "paypal",
        },
      });

      const subNote =
        pkg.mode === "subscription" ? "（30 天权益，到期需重新购买）" : "";
      const paypal = await createPayPalOrder({
        amountUsd: paypalAmountUsd(pkg),
        description: `PixSell ${pkg.label}${subNote}`,
        customId: order.id,
        returnUrl: `${base}/pricing?checkout=success&provider=paypal&token={token}`,
        cancelUrl: `${base}/pricing?checkout=cancel&provider=paypal`,
      });

      await prisma.paymentOrder.update({
        where: { id: order.id },
        data: { paypalOrderId: paypal.paypalOrderId },
      });

      return NextResponse.json({
        url: paypal.approveUrl,
        provider: "paypal",
      });
    }

    const stripe = getStripe();
    const priceId = process.env[pkg.stripePriceEnv];

    if (!stripe || !priceId) {
      return NextResponse.json({ error: "支付未配置，请联系管理员" }, { status: 503 });
    }

    const order = await prisma.paymentOrder.create({
      data: {
        userId: session.id,
        packageType: pkg.type,
        amountCents: pkg.priceCny * 100,
        creditsGranted: pkg.credits,
        status: PaymentStatus.PENDING,
        paymentProvider: "stripe",
      },
    });

    const checkoutSession = await stripe.checkout.sessions.create({
      mode: pkg.mode,
      payment_method_types: ["card"],
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: `${base}/pricing?checkout=success&order=${order.id}`,
      cancel_url: `${base}/pricing?checkout=cancel`,
      client_reference_id: session.id,
      metadata: {
        userId: session.id,
        packageType: pkg.type,
        orderId: order.id,
      },
      customer_email: session.email,
    });

    await prisma.paymentOrder.update({
      where: { id: order.id },
      data: { stripeSessionId: checkoutSession.id },
    });

    if (!checkoutSession.url) {
      return NextResponse.json({ error: "Stripe 未返回支付链接" }, { status: 502 });
    }

    return NextResponse.json({ url: checkoutSession.url, provider: "stripe" });
  } catch (error) {
    console.error("[payments/checkout]", error);
    return NextResponse.json({ error: "创建支付失败" }, { status: 500 });
  }
}
