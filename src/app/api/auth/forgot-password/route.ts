import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendPasswordResetEmail } from "@/lib/email";
import { validateEmail } from "@/lib/auth";

function generateCode(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

export async function POST(request: Request) {
  try {
    const { email } = await request.json();

    if (!email || !validateEmail(email)) {
      return NextResponse.json({ error: "邮箱格式不正确" }, { status: 400 });
    }

    const okMessage = "如果该邮箱已注册，重置验证码已发送";
    const user = await prisma.user.findUnique({ where: { email } });

    if (!user) {
      return NextResponse.json({ message: okMessage });
    }

    const recentCodes = await prisma.emailVerification.count({
      where: {
        email,
        type: "RESET_PASSWORD",
        createdAt: { gte: new Date(Date.now() - 60 * 1000) },
      },
    });
    if (recentCodes >= 3) {
      return NextResponse.json({ error: "请求过于频繁，请 1 分钟后再试" }, { status: 429 });
    }

    const code = generateCode();
    await prisma.emailVerification.create({
      data: {
        email,
        code,
        type: "RESET_PASSWORD",
        expiresAt: new Date(Date.now() + 10 * 60 * 1000),
      },
    });

    const sent = await sendPasswordResetEmail(email, code);

    if (!sent && process.env.NODE_ENV === "production") {
      return NextResponse.json({ error: "邮件服务未配置" }, { status: 503 });
    }

    if (!sent) {
      console.log(`[DEV] 重置验证码 ${email}: ${code}`);
      return NextResponse.json({ message: okMessage, devCode: code });
    }

    return NextResponse.json({ message: okMessage });
  } catch (error) {
    console.error("[auth/forgot-password]", error);
    return NextResponse.json({ error: "发送失败" }, { status: 500 });
  }
}
