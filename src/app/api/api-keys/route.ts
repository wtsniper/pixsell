import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { hasApiAccess } from "@/lib/entitlements";
import { createApiKey, listApiKeys, revokeApiKey } from "@/lib/api-keys";
import { isAdminUser } from "@/lib/credits";

export async function GET(request: NextRequest) {
  const session = await requireAuth(request);
  if (session instanceof NextResponse) return session;

  const allowed =
    (await hasApiAccess(session.id)) || (await isAdminUser(session.id));
  if (!allowed) {
    return NextResponse.json({ error: "需要 Business 订阅才能使用 API" }, { status: 403 });
  }

  const keys = await listApiKeys(session.id);
  return NextResponse.json({ keys });
}

export async function POST(request: NextRequest) {
  const session = await requireAuth(request);
  if (session instanceof NextResponse) return session;

  const allowed =
    (await hasApiAccess(session.id)) || (await isAdminUser(session.id));
  if (!allowed) {
    return NextResponse.json({ error: "需要 Business 订阅才能使用 API" }, { status: 403 });
  }

  const { name } = await request.json();
  if (!name?.trim()) {
    return NextResponse.json({ error: "请提供 Key 名称" }, { status: 400 });
  }

  const created = await createApiKey(session.id, name.trim());
  return NextResponse.json({ ...created, message: "请妥善保存，Key 仅显示一次" });
}

export async function DELETE(request: NextRequest) {
  const session = await requireAuth(request);
  if (session instanceof NextResponse) return session;

  const { keyId } = await request.json();
  if (!keyId) return NextResponse.json({ error: "keyId required" }, { status: 400 });

  await revokeApiKey(session.id, keyId);
  return NextResponse.json({ success: true });
}
