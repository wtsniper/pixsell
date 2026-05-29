/**
 * 用户提供的测试图修复验证
 * node scripts/test-user-images.mjs
 */
const BASE = process.env.BASE ?? "http://localhost:3002";

const IMAGES = [
  {
    name: "亚马逊白底鞋图（尺寸不足）",
    path: "C:/Users/12370/.cursor/projects/e-work-pixsell/assets/c__Users_12370_AppData_Roaming_Cursor_User_workspaceStorage_empty-window_images_71NspMyR5KL._AC_SY695_-bd6ce9f9-d87e-4fae-b0e9-e8d0b153cd4e.png",
    category: "shoes",
  },
  {
    name: "电压力锅 lifestyle 促销图",
    path: "C:/Users/12370/.cursor/projects/e-work-pixsell/assets/c__Users_12370_AppData_Roaming_Cursor_User_workspaceStorage_empty-window_images_81I-eHrw9fL._AC_SY879_-1b286f50-07b1-4ac3-b1f9-e9b7c92edf9f.png",
    category: "electronics",
  },
];

function cookieJar() {
  let cookie = "";
  return {
    apply(res) {
      for (const c of res.headers.getSetCookie?.() ?? []) {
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
  const x = +m[1];
  const y = +m[3];
  if (m[2] === "+") return String(x + y);
  if (m[2] === "-") return String(x - y);
  return String(x * y);
}

async function loginAdmin(jar) {
  const cap = await fetch(`${BASE}/api/auth/captcha`).then((r) => r.json());
  const res = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: process.env.ADMIN_EMAIL ?? "admin@pixsell.local",
      password: process.env.ADMIN_PASSWORD ?? "PixSell@Admin2026",
      captchaToken: cap.token,
      captchaAnswer: solveCaptcha(cap.question),
    }),
  });
  jar.apply(res);
  if (!res.ok) throw new Error(await res.text());
}

async function main() {
  const { readFileSync, existsSync } = await import("fs");
  const { basename } = await import("path");
  const jar = cookieJar();
  await loginAdmin(jar);

  console.log(`\n用户测试图修复验证 → ${BASE}\n`);

  for (const img of IMAGES) {
    if (!existsSync(img.path)) {
      console.log(`⏭ 跳过（文件不存在）: ${img.name}`);
      continue;
    }

    const buf = readFileSync(img.path);
    const fileName = basename(img.path);

    const checkFd = new FormData();
    checkFd.append("file", new Blob([buf], { type: "image/png" }), fileName);
    checkFd.append("category", img.category);
    const check = await fetch(`${BASE}/api/compliance/check`, {
      method: "POST",
      body: checkFd,
    }).then((r) => r.json());

    const fixFd = new FormData();
    fixFd.append("file", new Blob([buf], { type: "image/png" }), fileName);
    fixFd.append("exportMode", "amazon");
    fixFd.append("category", img.category);
    const fix = await fetch(`${BASE}/api/fix/white-bg`, {
      method: "POST",
      body: fixFd,
      headers: jar.headers(),
    }).then((r) => r.json());

    const fails = check.report?.items?.filter((i) => i.status === "fail").map((i) => i.label) ?? [];
    const remaining = fix.compliance?.items?.filter((i) => i.status === "fail").map((i) => i.label) ?? [];

    console.log(`【${img.name}】`);
    console.log(`  修复前 fail: ${fails.join("、") || "无"}`);
    console.log(`  修复方法: ${fix.method ?? "-"}`);
    console.log(`  输出: ${fix.width}×${fix.height} · 可下载 ${fix.exports?.length ?? 0} 个文件`);
    console.log(`  合规: ${fix.compliance?.passed ? "通过" : "未通过"} · 积分 ${fix.creditsUsed}${fix.refunded ? "（已退还）" : ""}`);
    if (remaining.length) console.log(`  仍 fail: ${remaining.join("、")}`);
    if (fix.resultUrl) console.log(`  下载: ${BASE}${fix.resultUrl}`);
    console.log("");
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
