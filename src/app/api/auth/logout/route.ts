import { NextResponse } from "next/server";
import { clearSessionCookie } from "@/lib/auth";

export async function POST() {
  const response = NextResponse.json({ message: "已退出登录" });
  clearSessionCookie(response);
  return response;
}
