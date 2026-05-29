/**
 * 单张图片检测 + 修复测试
 * node scripts/test-fix-image.mjs <image-path>
 */
import { readFileSync } from "fs";
import { basename } from "path";

const BASE = process.env.BASE ?? "http://localhost:3002";
const imagePath =
  process.argv[2] ??
  "C:/Users/12370/.cursor/projects/e-work-pixsell/assets/c__Users_12370_AppData_Roaming_Cursor_User_workspaceStorage_empty-window_images_81I-eHrw9fL._AC_SY879_-1b286f50-07b1-4ac3-b1f9-e9b7c92edf9f.png";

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
  const json = await res.json();
  if (!res.ok) throw new Error(JSON.stringify(json));
}

async function main() {
  const buf = readFileSync(imagePath);
  const fileName = basename(imagePath);
  console.log(`\n测试图片: ${fileName} (${(buf.length / 1024).toFixed(1)} KB)\n`);

  // 1. 匿名检测
  const checkFd = new FormData();
  checkFd.append("file", new Blob([buf], { type: "image/png" }), fileName);
  checkFd.append("category", "electronics");

  const checkRes = await fetch(`${BASE}/api/compliance/check`, {
    method: "POST",
    body: checkFd,
  });
  const checkJson = await checkRes.json();
  if (!checkRes.ok) {
    console.error("检测失败:", checkJson);
    process.exit(1);
  }

  const r = checkJson.report;
  console.log("=== 合规检测 ===");
  console.log(`尺寸: ${r.width}×${r.height} · ${r.format}`);
  console.log(`合规得分: ${r.score}/100 · 通过: ${r.passed ? "是" : "否"}`);
  console.log(`Suppress 风险: ${r.suppressionRisk.score}/100 (${r.suppressionRisk.label})`);
  console.log(`导出门禁: ${r.exportGate?.allowed ? "允许" : "禁止"} — ${r.exportGate?.reason ?? ""}`);
  console.log("\n主要问题:");
  for (const item of r.items.filter((i) => i.status !== "pass")) {
    console.log(`  [${item.status}] ${item.label}: ${item.detail}`);
  }
  if (r.actionPlan?.length) {
    console.log("\n整改建议 (前3条):");
    for (const step of r.actionPlan.slice(0, 3)) {
      console.log(`  ${step.priority}. ${step.title}${step.autoFixable ? " (可一键修复)" : ""}`);
    }
  }

  // 2. 登录后修复
  const jar = cookieJar();
  await loginAdmin(jar);
  console.log("\n=== 白底修复 (Amazon 2000²) ===");

  const fixFd = new FormData();
  fixFd.append("file", new Blob([buf], { type: "image/png" }), fileName);
  fixFd.append("exportMode", "amazon");
  fixFd.append("category", "electronics");
  fixFd.append("asin", "B0TESTCOOK");

  const t0 = Date.now();
  const fixRes = await fetch(`${BASE}/api/fix/white-bg`, {
    method: "POST",
    body: fixFd,
    headers: jar.headers(),
  });
  const fixJson = await fixRes.json();
  const elapsed = ((Date.now() - t0) / 1000).toFixed(1);

  if (!fixRes.ok) {
    console.error(`修复失败 (${fixRes.status}, ${elapsed}s):`, fixJson);
    process.exit(1);
  }

  console.log(`耗时: ${elapsed}s`);
  console.log(`方法: ${fixJson.method ?? "unknown"}`);
  console.log(`消耗积分: ${fixJson.creditsUsed ?? 0}${fixJson.refunded ? " (已退还)" : ""}`);
  console.log(`修复后尺寸: ${fixJson.width}×${fixJson.height}`);
  console.log(
    `修复后合规: ${fixJson.compliance?.passed ? "通过" : "未通过"} · 风险 ${fixJson.compliance?.suppressionRisk?.score}`
  );
  console.log(`导出门禁: ${fixJson.exportGate?.allowed ? "允许" : "禁止"}`);
  if (fixJson.exports?.length) {
    console.log("\n导出文件:");
    for (const e of fixJson.exports) {
      console.log(`  ${e.label}: ${e.filename} (${e.width}×${e.height})`);
      console.log(`  URL: ${BASE}${e.url.startsWith("http") ? e.url.replace(BASE, "") : e.url}`);
    }
  }
  if (fixJson.resultUrl) {
    console.log(`\n预览: ${BASE}${fixJson.resultUrl.startsWith("http") ? fixJson.resultUrl.replace(BASE, "") : fixJson.resultUrl}`);
  }

  console.log("\n测试完成。\n");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
