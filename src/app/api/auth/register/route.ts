import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import {
  signSessionToken,
  setSessionCookie,
  validateEmail,
} from "@/lib/auth";
import { grantSignupBonus } from "@/lib/credits";

function validateName(name: string): boolean {
  return name.trim().length >= 2 && name.trim().length <= 50;
}

function validatePassword(password: string): boolean {
  if (password.length < 6 || password.length > 128) return false;
  return /[a-zA-Z]/.test(password) && /\d/.test(password);
}

export async function POST(request: Request) {
  try {
    const { name, email, password, verificationCode } = await request.json();

    if (!name || !email || !password || !verificationCode) {
      return NextResponse.json({ error: "请填写完整注册信息" }, { status: 400 });
    }
    if (!validateName(name)) {
      return NextResponse.json({ error: "昵称需 2–50 个字符" }, { status: 400 });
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

    const verification = await prisma.emailVerification.findFirst({
      where: {
        email,
        code: verificationCode,
        type: "REGISTER",
        used: true,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: "desc" },
    });

    if (!verification) {
      return NextResponse.json({ error: "请先完成邮箱验证" }, { status: 400 });
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json({ error: "该邮箱已注册" }, { status: 409 });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await prisma.user.create({
      data: {
        name: name.trim(),
        email,
        passwordHash,
        emailVerified: new Date(),
        role: "USER",
      },
    });

    await grantSignupBonus(user.id);

    const payload = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    };
    const token = signSessionToken(payload);
    const response = NextResponse.json(
      { message: "注册成功", user: payload },
      { status: 201 }
    );
    setSessionCookie(response, token);
    return response;
  } catch (error) {
    console.error("[auth/register]", error);
    return NextResponse.json({ error: "注册失败" }, { status: 500 });
  }
}
