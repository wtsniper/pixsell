import JSZip from "jszip";

const IMAGE_EXT = /\.(jpe?g|png|webp)$/i;
const MAX_FILES = 50;
const MAX_ZIP_BYTES = 100 * 1024 * 1024;

export interface ZipImageEntry {
  fileName: string;
  buffer: Buffer;
}

export async function extractImagesFromZip(zipBuffer: Buffer): Promise<ZipImageEntry[]> {
  if (zipBuffer.length > MAX_ZIP_BYTES) {
    throw new Error(`ZIP 超过 ${MAX_ZIP_BYTES / 1024 / 1024}MB 上限`);
  }

  const zip = await JSZip.loadAsync(zipBuffer);
  const entries: ZipImageEntry[] = [];

  for (const [path, file] of Object.entries(zip.files)) {
    if (file.dir) continue;
    const baseName = path.split("/").pop() ?? path;
    if (!IMAGE_EXT.test(baseName)) continue;
    if (baseName.startsWith("._") || baseName.startsWith(".")) continue;

    entries.push({
      fileName: baseName,
      buffer: Buffer.from(await file.async("arraybuffer")),
    });
  }

  entries.sort((a, b) => a.fileName.localeCompare(b.fileName));

  if (entries.length === 0) {
    throw new Error("ZIP 内未找到 JPG/PNG/WEBP 图片");
  }
  if (entries.length > MAX_FILES) {
    throw new Error(`单次最多 ${MAX_FILES} 张，当前 ${entries.length} 张`);
  }

  return entries;
}

export function parseCsvAsinMap(csvText: string): Map<string, string> {
  const map = new Map<string, string>();
  const lines = csvText.split(/\r?\n/).filter(Boolean);
  if (lines.length < 2) return map;

  const header = lines[0].split(",").map((h) => h.trim().toLowerCase());
  const fileIdx = header.findIndex((h) => h.includes("file") || h.includes("filename") || h === "name");
  const asinIdx = header.findIndex((h) => h === "asin" || h.includes("sku"));

  if (fileIdx < 0 || asinIdx < 0) return map;

  for (const line of lines.slice(1)) {
    const cols = line.split(",").map((c) => c.trim());
    const fileName = cols[fileIdx];
    const asin = cols[asinIdx]?.toUpperCase();
    if (fileName && asin?.match(/^B0[A-Z0-9]{8}$/)) {
      map.set(fileName.toLowerCase(), asin);
    }
  }

  return map;
}
