/**
 * PixSell 全功能集成测试
 * 用法: npm run test:all [-- --base=http://localhost:3002]
 */
import { writeFileSync, mkdirSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { execSync } from "child_process";

const BASE = process.argv.find((a) => a.startsWith("--base="))?.split("=")[1] ?? "http://localhost:3002";
const __dir = dirname(fileURLToPath(import.meta.url));
const TMP = join(__dir, ".test-tmp");

let passed = 0;
let failed = 0;
const errors = [];

function ok(name) {
  passed++;
  console.log(`  ✓ ${name}`);
}

function fail(name, err) {
  failed++;
  const msg = err instanceof Error ? err.message : String(err);
  errors.push({ name, msg });
  console.log(`  ✗ ${name}: ${msg}`);
}

async function req(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, options);
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = { _raw: text.slice(0, 300) };
  }
  return { res, json, text };
}

function cookieJar() {
  let cookie = "";
  return {
    apply(res) {
      const set = res.headers.getSetCookie?.() ?? [];
      for (const c of set) {
        const part = c.split(";")[0];
        const key = part.split("=")[0];
        cookie = cookie
          .split("; ")
          .filter((x) => x && !x.startsWith(`${key}=`))
          .concat(part)
          .filter(Boolean)
          .join("; ");
      }
    },
    headers: () => (cookie ? { Cookie: cookie } : {}),
  };
}

function solveCaptcha(question) {
  const m = question.match(/(\d+)\s*([+×\-])\s*(\d+)/);
  if (!m) throw new Error(`cannot parse captcha: ${question}`);
  const x = parseInt(m[1], 10);
  const y = parseInt(m[3], 10);
  if (m[2] === "+") return String(x + y);
  if (m[2] === "-") return String(x - y);
  if (m[2] === "×") return String(x * y);
  throw new Error(`unknown op ${m[2]}`);
}

async function createTestPng() {
  mkdirSync(TMP, { recursive: true });
  const sharp = (await import("sharp")).default;
  const white = await sharp({
    create: { width: 2000, height: 2000, channels: 3, background: { r: 255, g: 255, b: 255 } },
  })
    .composite([
      {
        input: await sharp({
          create: { width: 1700, height: 1700, channels: 3, background: { r: 80, g: 120, b: 200 } },
        })
          .png()
          .toBuffer(),
        left: 150,
        top: 150,
      },
    ])
    .jpeg({ quality: 92 })
    .toBuffer();
  return white;
}

async function loginAdmin(jar) {
  const email = process.env.ADMIN_EMAIL ?? "admin@pixsell.local";
  const password = process.env.ADMIN_PASSWORD ?? "PixSell@Admin2026";
  const cap = await req("/api/auth/captcha");
  const answer = solveCaptcha(cap.json.question);
  const { res, json } = await req("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, captchaToken: cap.json.token, captchaAnswer: answer }),
  });
  jar.apply(res);
  if (!res.ok) throw new Error(JSON.stringify(json));
}

async function main() {
  console.log(`\nPixSell 全功能测试 → ${BASE}\n`);

  try {
    execSync("node scripts/create-admin.mjs", { cwd: join(__dir, ".."), stdio: "pipe" });
  } catch {
    /* admin may exist */
  }

  const jar = cookieJar();
  const imgBuf = await createTestPng();

  try {
    const { res } = await req("/");
    if (!res.ok) throw new Error(`status ${res.status}`);
    ok("首页 /");
  } catch (e) {
    fail("首页", e);
  }

  for (const [name, path] of [
    ["规则版本 /api/rules", "/api/rules"],
    ["类目拒审率 /api/stats/category", "/api/stats/category?category=general"],
  ]) {
    try {
      const { res, json } = await req(path);
      if (!res.ok) throw new Error(JSON.stringify(json));
      ok(name);
    } catch (e) {
      fail(name, e);
    }
  }

  try {
    const fd = new FormData();
    fd.append("file", new Blob([imgBuf], { type: "image/jpeg" }), "test.jpg");
    fd.append("category", "general");
    const { res, json } = await req("/api/compliance/check", { method: "POST", body: fd });
    if (!res.ok || !json.report?.exportGate || !json.report?.ruleVersion) {
      throw new Error(JSON.stringify(json));
    }
    ok("匿名合规检测（OCR/门禁/规则版本/sRGB/QR）");
  } catch (e) {
    fail("匿名合规检测", e);
  }

  try {
    await loginAdmin(jar);
    ok("管理员登录");
  } catch (e) {
    fail("管理员登录", e);
    console.log("\n无法继续需登录的测试\n");
    process.exit(1);
  }

  try {
    const { res, json } = await req("/api/auth/me", { headers: jar.headers() });
    if (!res.ok || json.user?.role !== "ADMIN") throw new Error(JSON.stringify(json));
    ok("账户 /api/auth/me");
  } catch (e) {
    fail("账户 me", e);
  }

  try {
    const fd = new FormData();
    fd.append("file", new Blob([imgBuf], { type: "image/jpeg" }), "test.jpg");
    fd.append("category", "electronics");
    fd.append("asin", "B0TEST1234");
    const { res, json } = await req("/api/compliance/check", {
      method: "POST",
      body: fd,
      headers: jar.headers(),
    });
    if (!res.ok || !json.recordId) throw new Error(JSON.stringify(json));
    ok("登录检测 + ASIN 档案存档");
  } catch (e) {
    fail("登录检测存档", e);
  }

  try {
    const { res, json } = await req("/api/archive", { headers: jar.headers() });
    if (!res.ok || !json.records?.length) throw new Error(JSON.stringify(json));
    const id = json.records[0].id;
    const pdf = await req(`/api/archive/${id}/appeal`, { headers: jar.headers() });
    if (!pdf.res.ok || !pdf.text.startsWith("%PDF")) throw new Error(`pdf status ${pdf.res.status}`);
    ok("ASIN 档案 + 申诉 PDF");
  } catch (e) {
    fail("档案/申诉 PDF", e);
  }

  try {
    const fd = new FormData();
    fd.append("file", new Blob([imgBuf], { type: "image/jpeg" }), "test.jpg");
    fd.append("exportMode", "multi");
    fd.append("category", "general");
    const { res, json } = await req("/api/fix/white-bg", {
      method: "POST",
      body: fd,
      headers: jar.headers(),
    });
    if (!res.ok) throw new Error(JSON.stringify(json));
    ok(`白底修复（exports=${json.exports?.length ?? 0}, gate=${json.exportGate?.allowed})`);
  } catch (e) {
    fail("白底修复", e);
  }

  try {
    const { res } = await req("/api/settings", {
      method: "PUT",
      headers: { ...jar.headers(), "Content-Type": "application/json" },
      body: JSON.stringify({ ruleAlertEmail: true }),
    });
    if (!res.ok) throw new Error(`status ${res.status}`);
    ok("通知设置 /api/settings");
  } catch (e) {
    fail("通知设置", e);
  }

  try {
    const { res, json } = await req("/api/bot/wechat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ imageBase64: imgBuf.toString("base64"), category: "general" }),
    });
    if (!res.ok || json.riskScore == null) throw new Error(JSON.stringify(json));
    ok("企微 Bot /api/bot/wechat");
  } catch (e) {
    fail("企微 Bot", e);
  }

  try {
    const keyRes = await req("/api/api-keys", {
      method: "POST",
      headers: { ...jar.headers(), "Content-Type": "application/json" },
      body: JSON.stringify({ name: "integration-test" }),
    });
    if (!keyRes.res.ok || !keyRes.json.key) throw new Error(JSON.stringify(keyRes.json));

    const fd = new FormData();
    fd.append("file", new Blob([imgBuf], { type: "image/jpeg" }), "test.jpg");
    const v1 = await req("/api/v1/compliance/check", {
      method: "POST",
      body: fd,
      headers: { Authorization: `Bearer ${keyRes.json.key}` },
    });
    if (!v1.res.ok) throw new Error(JSON.stringify(v1.json));
    ok("B2B API Key + v1 检测");
  } catch (e) {
    fail("B2B API", e);
  }

  try {
    const fd = new FormData();
    fd.append("file", new Blob([imgBuf], { type: "image/jpeg" }), "test.jpg");
    fd.append("category", "general");
    const { res, json } = await req("/api/matrix/generate", {
      method: "POST",
      body: fd,
      headers: jar.headers(),
    });
    if (!res.ok || json.variants?.length !== 5) throw new Error(JSON.stringify(json));
    ok("多店矩阵 5 变体");
  } catch (e) {
    fail("多店矩阵", e);
  }

  try {
    const JSZip = (await import("jszip")).default;
    const zip = new JSZip();
    zip.file("B0BATCH001.jpg", imgBuf);
    zip.file("B0BATCH002.jpg", imgBuf);
    const zipBuf = await zip.generateAsync({ type: "nodebuffer" });
    const fd = new FormData();
    fd.append("zip", new Blob([zipBuf], { type: "application/zip" }), "batch.zip");
    fd.append("mode", "check");
    fd.append("category", "general");
    const { res, json } = await req("/api/batch", {
      method: "POST",
      body: fd,
      headers: jar.headers(),
    });
    if (!res.ok || json.job?.totalItems !== 2) throw new Error(JSON.stringify(json));
    ok("批量 ZIP 审计");
  } catch (e) {
    fail("批量 ZIP", e);
  }

  try {
    const { res, json } = await req("/api/admin/stats", { headers: jar.headers() });
    if (!res.ok) throw new Error(JSON.stringify(json));
    ok("管理后台统计");
  } catch (e) {
    fail("管理后台", e);
  }

  try {
    const pages = ["/check", "/batch", "/archive", "/pricing", "/sourcing", "/matrix", "/developer", "/settings", "/admin"];
    for (const p of pages) {
      const { res } = await req(p);
      if (!res.ok) throw new Error(`${p} status ${res.status}`);
    }
    ok(`页面路由 (${pages.length} 个)`);
  } catch (e) {
    fail("页面路由", e);
  }

  console.log(`\n结果: ${passed} 通过, ${failed} 失败\n`);
  if (errors.length) {
    for (const e of errors) console.log(`  - ${e.name}: ${e.msg}`);
    process.exit(1);
  }
  console.log("全部测试通过，本地验证完成，可以准备上线。\n");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
