import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { getCreditBalance } from "@/lib/credits";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const session = await requireAuth(request);
  if (session instanceof NextResponse) return session;

  const [balance, transactions] = await Promise.all([
    getCreditBalance(session.id),
    prisma.creditTransaction.findMany({
      where: { userId: session.id },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: {
        id: true,
        amount: true,
        type: true,
        description: true,
        createdAt: true,
      },
    }),
  ]);

  return NextResponse.json({ balance, transactions });
}
