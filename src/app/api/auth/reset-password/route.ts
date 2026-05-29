import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { verifyCaptchaToken } from "@/lib/captcha";
import { validateEmail } from "@/lib/auth";

function validatePassword(password: string): boolean {
  if (password.length < 6 || password.length > 128) return false;
  return /[a-zA-Z]/.test(password) && /\d/.test(password);
}

export async function POST(request: Request) {
  try {
    const { email, code, password, captchaToken, captchaAnswer } =
      await request.json();

    if (!email || !code || !password) {
      return NextResponse.json({ error: "请填写完整信息" }, { status: 400 });
    }
    if (!validateEmail(email)) {
      return NextResponse.json({ error: "邮箱格式不正确" }, { status: 400 });
    }
    if (!validatePassword(password)) {
      return NextResponse.json(
        { error: "密码需 6–128 位，且包含字母和数字" },
        { status: 400 }
      );
    }
    if (!captchaToken || !captchaAnswer || !verifyCaptchaToken(captchaToken, captchaAnswer)) {
      return NextResponse.json({ error: "验证码错误，请重试" }, { status: 400 });
    }

    const verification = await prisma.emailVerification.findFirst({
      where: {
        email,
        code,
        type: "RESET_PASSWORD",
        used: false,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: "desc" },
    });

    if (!verification) {
      return NextResponse.json({ error: "验证码无效或已过期" }, { status: 400 });
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return NextResponse.json({ error: "验证码无效或已过期" }, { status: 400 });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: { passwordHash },
      }),
      prisma.emailVerification.update({
        where: { id: verification.id },
        data: { used: true },
      }),
      prisma.emailVerification.deleteMany({
        where: { email, type: "LOGIN_FAIL" },
      }),
    ]);

    return NextResponse.json({ message: "密码重置成功，请登录" });
  } catch (error) {
    console.error("[auth/reset-password]", error);
    return NextResponse.json({ error: "重置失败" }, { status: 500 });
  }
}
