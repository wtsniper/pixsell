import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  try {
    const { email, code } = await request.json();

    if (!email || !code) {
      return NextResponse.json({ error: "请填写邮箱和验证码" }, { status: 400 });
    }

    const verification = await prisma.emailVerification.findFirst({
      where: {
        email,
        code,
        type: "REGISTER",
        used: false,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: "desc" },
    });

    if (!verification) {
      return NextResponse.json({ error: "验证码无效或已过期" }, { status: 400 });
    }

    await prisma.emailVerification.update({
      where: { id: verification.id },
      data: { used: true },
    });

    return NextResponse.json({ message: "验证成功" });
  } catch (error) {
    console.error("[auth/verify-code]", error);
    return NextResponse.json({ error: "验证失败" }, { status: 500 });
  }
}
