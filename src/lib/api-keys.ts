import { createHash, randomBytes } from "crypto";
import { prisma } from "@/lib/prisma";

function hashKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

export function generateApiKey(): { key: string; prefix: string; hash: string } {
  const raw = randomBytes(24).toString("hex");
  const key = `pxs_${raw}`;
  const prefix = key.slice(0, 12);
  return { key, prefix, hash: hashKey(key) };
}

export async function createApiKey(userId: string, name: string) {
  const { key, prefix, hash } = generateApiKey();
  await prisma.apiKey.create({
    data: { userId, name, keyHash: hash, keyPrefix: prefix },
  });
  return { key, prefix, name };
}

export async function listApiKeys(userId: string) {
  return prisma.apiKey.findMany({
    where: { userId, revokedAt: null },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      keyPrefix: true,
      lastUsedAt: true,
      createdAt: true,
    },
  });
}

export async function revokeApiKey(userId: string, keyId: string) {
  return prisma.apiKey.updateMany({
    where: { id: keyId, userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function verifyApiKey(key: string): Promise<{ userId: string; keyId: string } | null> {
  const hash = hashKey(key);
  const record = await prisma.apiKey.findFirst({
    where: { keyHash: hash, revokedAt: null },
  });
  if (!record) return null;

  await prisma.apiKey.update({
    where: { id: record.id },
    data: { lastUsedAt: new Date() },
  });

  return { userId: record.userId, keyId: record.id };
}

export function extractApiKey(request: Request): string | null {
  const auth = request.headers.get("authorization");
  if (auth?.startsWith("Bearer ")) return auth.slice(7).trim();
  return request.headers.get("x-api-key");
}
