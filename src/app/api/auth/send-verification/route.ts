import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendVerificationEmail } from "@/lib/email";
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

    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      return NextResponse.json({ error: "该邮箱已注册" }, { status: 409 });
    }

    const recentCodes = await prisma.emailVerification.count({
      where: {
        email,
        createdAt: { gte: new Date(Date.now() - 60 * 1000) },
      },
    });
    if (recentCodes >= 3) {
      return NextResponse.json({ error: "请求过于频繁，请 1 分钟后再试" }, { status: 429 });
    }

    const code = generateCode();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await prisma.emailVerification.create({
      data: { email, code, type: "REGISTER", expiresAt },
    });

    const sent = await sendVerificationEmail(email, code);

    if (!sent) {
      if (process.env.NODE_ENV === "production") {
        return NextResponse.json({ error: "邮件服务未配置，请联系管理员" }, { status: 503 });
      }
      console.log(`[DEV] 注册验证码 ${email}: ${code}`);
      return NextResponse.json({
        message: "验证码已发送（开发模式）",
        devCode: code,
      });
    }

    return NextResponse.json({ message: "验证码已发送到您的邮箱" });
  } catch (error) {
    console.error("[auth/send-verification]", error);
    return NextResponse.json({ error: "发送失败" }, { status: 500 });
  }
}
