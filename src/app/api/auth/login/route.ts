import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { verifyCaptchaToken } from "@/lib/captcha";
import { signSessionToken, setSessionCookie, validateEmail, validatePassword } from "@/lib/auth";

const WINDOW_MS = 30 * 60 * 1000;
const MAX_FAILS = 10;

async function countRecentFails(email: string): Promise<number> {
  const since = new Date(Date.now() - WINDOW_MS);
  return prisma.emailVerification.count({
    where: { email, type: "LOGIN_FAIL", createdAt: { gte: since } },
  });
}

async function recordFail(email: string) {
  await prisma.emailVerification.create({
    data: {
      email,
      code: "fail",
      type: "LOGIN_FAIL",
      expiresAt: new Date(Date.now() + WINDOW_MS),
    },
  });
}

async function clearFails(email: string) {
  await prisma.emailVerification.deleteMany({
    where: { email, type: "LOGIN_FAIL" },
  });
}

export async function POST(request: Request) {
  try {
    const { email, password, captchaToken, captchaAnswer } = await request.json();

    if (!email || !password) {
      return NextResponse.json({ error: "请填写邮箱和密码" }, { status: 400 });
    }
    if (!validateEmail(email)) {
      return NextResponse.json({ error: "邮箱格式不正确" }, { status: 400 });
    }
    if (!validatePassword(password)) {
      return NextResponse.json({ error: "密码需 6–128 位" }, { status: 400 });
    }

    const fails = await countRecentFails(email);
    if (fails >= MAX_FAILS) {
      return NextResponse.json(
        {
          error: "登录失败次数过多，账号已锁定 30 分钟",
          lockedOut: true,
        },
        { status: 429 }
      );
    }

    if (!captchaToken || !captchaAnswer) {
      return NextResponse.json({ error: "请完成验证码" }, { status: 400 });
    }
    if (!verifyCaptchaToken(captchaToken, captchaAnswer)) {
      return NextResponse.json({ error: "验证码错误，请重试" }, { status: 400 });
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      await recordFail(email);
      const newFails = fails + 1;
      return NextResponse.json(
        {
          error: "邮箱或密码错误",
          attemptsLeft: Math.max(0, MAX_FAILS - newFails),
        },
        { status: 401 }
      );
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      await recordFail(email);
      const newFails = fails + 1;
      return NextResponse.json(
        {
          error: "邮箱或密码错误",
          attemptsLeft: Math.max(0, MAX_FAILS - newFails),
          lockedOut: newFails >= MAX_FAILS,
        },
        { status: 401 }
      );
    }

    await clearFails(email);

    const payload = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role ?? "USER",
    };
    const token = signSessionToken(payload);
    const response = NextResponse.json({
      message: "登录成功",
      user: {
        ...payload,
        unlimitedCredits: payload.role === "ADMIN",
      },
    });
    setSessionCookie(response, token);
    return response;
  } catch (error) {
    console.error("[auth/login]", error);
    return NextResponse.json({ error: "登录失败" }, { status: 500 });
  }
}
