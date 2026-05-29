import { NextResponse } from "next/server";
import { createCaptchaChallenge } from "@/lib/captcha";

export async function GET() {
  const { question, token } = createCaptchaChallenge();
  return NextResponse.json({ question, token });
}
