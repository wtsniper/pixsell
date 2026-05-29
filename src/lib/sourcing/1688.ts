const MAX_URLS = 30;
const FETCH_TIMEOUT = 15000;

export interface SourcedImage {
  url: string;
  fileName: string;
  buffer: Buffer;
}

export function parseImageUrls(text: string): string[] {
  const urls = text
    .split(/[\n,\s]+/)
    .map((s) => s.trim())
    .filter((s) => /^https?:\/\/.+\.(jpe?g|png|webp)(\?.*)?$/i.test(s));

  return [...new Set(urls)].slice(0, MAX_URLS);
}

export async function fetchSourcedImages(urls: string[]): Promise<SourcedImage[]> {
  const results: SourcedImage[] = [];

  for (const url of urls) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT);
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timer);

      if (!res.ok) continue;
      const contentType = res.headers.get("content-type") ?? "";
      if (!contentType.includes("image")) continue;

      const buffer = Buffer.from(await res.arrayBuffer());
      const ext = url.match(/\.(jpe?g|png|webp)/i)?.[1] ?? "jpg";
      const fileName = `1688-${results.length + 1}.${ext}`;

      results.push({ url, fileName, buffer });
    } catch (err) {
      console.warn("[1688] fetch failed:", url, err);
    }
  }

  if (results.length === 0) {
    throw new Error("未能从 URL 列表下载任何图片，请确认链接为可直接访问的图片地址");
  }

  return results;
}
