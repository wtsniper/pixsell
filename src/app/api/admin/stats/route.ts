import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const session = await requireAdmin(request);
  if (session instanceof NextResponse) return session;

  const [users, records, batches, payments, pendingFeedback] = await Promise.all([
    prisma.user.count(),
    prisma.complianceRecord.count(),
    prisma.batchJob.count(),
    prisma.paymentOrder.count({ where: { status: "COMPLETED" } }),
    prisma.rejectionFeedback.count({ where: { status: "PENDING" } }),
  ]);

  return NextResponse.json({
    users,
    records,
    batches,
    payments,
    pendingFeedback,
  });
}
