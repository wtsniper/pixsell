import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { PaymentStatus } from "@/lib/constants";
import { getPackage, grantCreditsForPackage } from "@/lib/stripe";
import { capturePayPalOrder } from "@/lib/paypal";
import { prisma } from "@/lib/prisma";

/** PayPal 回调后捕获付款并发放积分/权益 */
export async function POST(request: NextRequest) {
  const session = await requireAuth(request);
  if (session instanceof NextResponse) return session;

  try {
    const { paypalOrderId } = await request.json();
    if (!paypalOrderId || typeof paypalOrderId !== "string") {
      return NextResponse.json({ error: "缺少 PayPal 订单号" }, { status: 400 });
    }

    const order = await prisma.paymentOrder.findUnique({
      where: { paypalOrderId },
    });

    if (!order || order.userId !== session.id) {
      return NextResponse.json({ error: "订单不存在" }, { status: 404 });
    }

    if (order.status === PaymentStatus.COMPLETED) {
      return NextResponse.json({
        success: true,
        creditsGranted: order.creditsGranted,
        message: "订单已处理",
      });
    }

    const pkg = getPackage(order.packageType);
    if (!pkg) {
      return NextResponse.json({ error: "套餐无效" }, { status: 400 });
    }

    const { captureId, amountCents } = await capturePayPalOrder(paypalOrderId);
    const creditsGranted = await grantCreditsForPackage(session.id, pkg);

    await prisma.paymentOrder.update({
      where: { id: order.id },
      data: {
        status: PaymentStatus.COMPLETED,
        creditsGranted,
        amountCents,
        paypalCaptureId: captureId,
        completedAt: new Date(),
      },
    });

    return NextResponse.json({
      success: true,
      creditsGranted,
      message: `已开通 ${pkg.label}`,
    });
  } catch (error) {
    console.error("[payments/paypal/capture]", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "支付确认失败" },
      { status: 500 }
    );
  }
}
