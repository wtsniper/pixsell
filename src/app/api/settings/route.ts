import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  const session = await requireAuth(request);
  if (session instanceof NextResponse) return session;

  const settings = await prisma.userSettings.upsert({
    where: { userId: session.id },
    create: { userId: session.id },
    update: {},
  });

  return NextResponse.json({ settings });
}

export async function PUT(request: NextRequest) {
  const session = await requireAuth(request);
  if (session instanceof NextResponse) return session;

  const body = await request.json();
  const settings = await prisma.userSettings.upsert({
    where: { userId: session.id },
    create: {
      userId: session.id,
      ruleAlertEmail: body.ruleAlertEmail ?? true,
      wechatNotifyToken: body.wechatNotifyToken ?? null,
    },
    update: {
      ruleAlertEmail: body.ruleAlertEmail ?? true,
      wechatNotifyToken: body.wechatNotifyToken ?? null,
    },
  });

  return NextResponse.json({ settings });
}
