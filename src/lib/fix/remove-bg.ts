const REMOVEBG_URL = "https://api.remove.bg/v1.0/removebg";

export async function removeBackgroundWithApi(buffer: Buffer): Promise<Buffer> {
  const apiKey = process.env.REMOVEBG_API_KEY;
  if (!apiKey) {
    throw new Error("REMOVEBG_API_KEY not configured");
  }

  const formData = new FormData();
  formData.append("image_file", new Blob([new Uint8Array(buffer)]), "image.jpg");
  formData.append("size", "auto");
  formData.append("format", "png");

  const res = await fetch(REMOVEBG_URL, {
    method: "POST",
    headers: { "X-Api-Key": apiKey },
    body: formData,
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Remove.bg failed: ${res.status} ${text.slice(0, 200)}`);
  }

  return Buffer.from(await res.arrayBuffer());
}

export function hasRemoveBgApi(): boolean {
  return Boolean(process.env.REMOVEBG_API_KEY);
}
