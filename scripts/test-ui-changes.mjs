/**
 * 针对本次 UI/权限改动的补充测试
 */
const BASE = "http://localhost:3002";

let passed = 0;
let failed = 0;

function ok(name) {
  passed++;
  console.log(`  ✓ ${name}`);
}

function fail(name, msg) {
  failed++;
  console.log(`  ✗ ${name}: ${msg}`);
}

async function req(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, options);
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = { _raw: text.slice(0, 200) };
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

async function registerFreeUser(jar, email) {
  const send = await req("/api/auth/send-verification", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
  if (!send.res.ok || !send.json.devCode) {
    throw new Error(`send-verification: ${JSON.stringify(send.json)}`);
  }
  const code = send.json.devCode;

  const verify = await req("/api/auth/verify-code", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, code }),
  });
  if (!verify.res.ok) throw new Error(JSON.stringify(verify.json));

  const reg = await req("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "测试用户",
      email,
      password: "Test1234",
      verificationCode: code,
    }),
  });
  jar.apply(reg.res);
  if (!reg.res.ok) throw new Error(JSON.stringify(reg.json));
}

async function loginAdmin(jar) {
  const email = process.env.ADMIN_EMAIL ?? "admin@pixsell.local";
  const password = process.env.ADMIN_PASSWORD ?? "PixSell@Admin2026";
  const cap = await req("/api/auth/captcha");
  const answer = solveCaptcha(cap.json.question);
  const { res, json } = await req("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email,
      password,
      captchaToken: cap.json.token,
      captchaAnswer: answer,
    }),
  });
  jar.apply(res);
  if (!res.ok) throw new Error(JSON.stringify(json));
}

async function createTestImage() {
  const sharp = (await import("sharp")).default;
  return sharp({
    create: { width: 800, height: 800, channels: 3, background: { r: 255, g: 255, b: 255 } },
  })
    .jpeg()
    .toBuffer();
}

async function main() {
  console.log(`\nPixSell 改动专项测试 → ${BASE}\n`);

  // 1. 全局 Footer
  try {
    const pages = ["/", "/check", "/pricing", "/matrix", "/account"];
    for (const p of pages) {
      const { text, res } = await req(p);
      if (!res.ok) throw new Error(`${p} status ${res.status}`);
      if (!text.includes("PixSell · 跨境 Listing 视觉合规工作台")) {
        throw new Error(`${p} 缺少全局 Footer`);
      }
    }
    ok("全局 Footer（5 个页面）");
  } catch (e) {
    fail("全局 Footer", e.message);
  }

  // 2. 首页 6 档定价与 PACKAGES 一致
  try {
    const { text, res } = await req("/");
    if (!res.ok) throw new Error(`status ${res.status}`);
    for (const label of [
      "100 积分包",
      "500 积分包",
      "Pro 订阅",
      "Business 订阅",
      "旺季 500 SKU 审计包",
      "查看完整定价与购买",
    ]) {
      if (!text.includes(label)) throw new Error(`首页缺少「${label}」`);
    }
    ok("首页定价 6 档 + 购买链接");
  } catch (e) {
    fail("首页定价", e.message);
  }

  // 3. 管理后台中文统计标签（需登录 admin 看页面 HTML 或通过 API+页面）
  try {
    const jar = cookieJar();
    await loginAdmin(jar);
    const { text, res } = await req("/admin", { headers: jar.headers() });
    if (!res.ok) throw new Error(`status ${res.status}`);
    for (const label of ["用户数", "合规记录", "批量任务", "支付笔数", "待处理反馈"]) {
      if (!text.includes(label)) throw new Error(`admin 页缺少「${label}」`);
    }
    ok("管理后台统计中文标签");
  } catch (e) {
    fail("管理后台中文", e.message);
  }

  // 4. 申诉 PDF：免费用户 403，管理员 200
  try {
    const img = await createTestImage();
    const freeJar = cookieJar();
    const email = `free-${Date.now()}@test.local`;
    await registerFreeUser(freeJar, email);

    const fd = new FormData();
    fd.append("file", new Blob([img], { type: "image/jpeg" }), "test.jpg");
    fd.append("category", "general");
    fd.append("asin", "B0FREETEST");
    const check = await req("/api/compliance/check", {
      method: "POST",
      body: fd,
      headers: freeJar.headers(),
    });
    if (!check.res.ok) throw new Error(JSON.stringify(check.json));

    const archive = await req("/api/archive", { headers: freeJar.headers() });
    if (!archive.res.ok || !archive.json.records?.length) {
      throw new Error("免费用户无档案记录");
    }
    const recordId = archive.json.records[0].id;

    const denied = await req(`/api/archive/${recordId}/appeal`, {
      headers: freeJar.headers(),
    });
    if (denied.res.status !== 403) {
      throw new Error(`期望 403，实际 ${denied.res.status}`);
    }
    if (!denied.json.error?.includes("Pro")) {
      throw new Error(`错误信息不符: ${denied.json.error}`);
    }
    ok("免费用户申诉 PDF 返回 403");

    const adminJar = cookieJar();
    await loginAdmin(adminJar);
    const adminArchive = await req("/api/archive", { headers: adminJar.headers() });
    const adminId = adminArchive.json.records?.[0]?.id;
    if (!adminId) throw new Error("管理员无档案");
    const allowed = await req(`/api/archive/${adminId}/appeal`, {
      headers: adminJar.headers(),
    });
    if (!allowed.res.ok || !allowed.text.startsWith("%PDF")) {
      throw new Error(`管理员申诉 PDF 失败 status=${allowed.res.status}`);
    }
    ok("管理员申诉 PDF 仍可下载");
  } catch (e) {
    fail("申诉 PDF 权限", e.message);
  }

  console.log(`\n结果: ${passed} 通过, ${failed} 失败\n`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
