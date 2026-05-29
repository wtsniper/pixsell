import { NextResponse } from "next/server";
import { verifyApiKey, extractApiKey } from "@/lib/api-keys";
import { hasApiAccess } from "@/lib/entitlements";
import { isAdminUser } from "@/lib/credits";

export async function requireApiAuth(
  request: Request
): Promise<{ userId: string; keyId: string } | NextResponse> {
  const key = extractApiKey(request);
  if (!key) {
    return NextResponse.json({ error: "缺少 API Key（Authorization: Bearer pxs_...）" }, { status: 401 });
  }

  const auth = await verifyApiKey(key);
  if (!auth) {
    return NextResponse.json({ error: "无效或已吊销的 API Key" }, { status: 401 });
  }

  const allowed =
    (await hasApiAccess(auth.userId)) || (await isAdminUser(auth.userId));
  if (!allowed) {
    return NextResponse.json(
      { error: "当前账户未开通 B2B API，请购买 Business 订阅" },
      { status: 403 }
    );
  }

  return auth;
}
