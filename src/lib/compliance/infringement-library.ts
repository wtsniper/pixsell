import { readFile, writeFile, mkdir } from "fs/promises";
import { dirname } from "path";
import { prisma } from "@/lib/prisma";

const LOCAL_DIR = process.env.STORAGE_LOCAL_DIR ?? "storage";
const HASH_FILE = `${LOCAL_DIR}/infringement/known-hashes.json`;

interface HashEntry {
  hash: string;
  source: string;
  addedAt: string;
}

async function loadEntries(): Promise<HashEntry[]> {
  try {
    const raw = await readFile(HASH_FILE, "utf-8");
    const parsed = JSON.parse(raw) as HashEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function saveEntries(entries: HashEntry[]) {
  await mkdir(dirname(HASH_FILE), { recursive: true });
  await writeFile(HASH_FILE, JSON.stringify(entries, null, 2), "utf-8");
}

export async function getKnownInfringementHashes(): Promise<string[]> {
  const entries = await loadEntries();
  return entries.map((e) => e.hash);
}

export async function addInfringementHash(hash: string, source: string) {
  const entries = await loadEntries();
  if (entries.some((e) => e.hash === hash)) return;
  entries.push({ hash, source, addedAt: new Date().toISOString() });
  if (entries.length > 500) entries.splice(0, entries.length - 500);
  await saveEntries(entries);
}

/** 管理员审阅拒审反馈时，将关联主图 hash 加入图库 */
export async function addInfringementFromFeedback(feedbackId: string) {
  const fb = await prisma.rejectionFeedback.findUnique({ where: { id: feedbackId } });
  if (!fb?.recordId) return;

  const record = await prisma.complianceRecord.findUnique({
    where: { id: fb.recordId },
    select: { perceptualHash: true, asin: true, fileName: true },
  });
  if (!record?.perceptualHash) return;

  const label = record.asin ?? record.fileName ?? fb.id;
  await addInfringementHash(record.perceptualHash, `拒审反馈 · ${label}`);
}
