import { Resend } from "resend";
import nodemailer from "nodemailer";

function getResendClient(): Resend | null {
  const key = process.env.RESEND_API_KEY;
  if (!key || key === "your-resend-api-key") return null;
  return new Resend(key);
}

function getSmtpTransport(): ReturnType<typeof nodemailer.createTransport> | null {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!host || !user || !pass) return null;
  return nodemailer.createTransport({
    host,
    port: parseInt(process.env.SMTP_PORT || "587"),
    secure: parseInt(process.env.SMTP_PORT || "587") === 465,
    auth: { user, pass },
  });
}

function buildHtml(
  code: string,
  siteUrl: string,
  fromName: string,
  purpose: "register" | "reset"
): string {
  const title = purpose === "reset" ? "重置密码" : "验证邮箱";
  const body =
    purpose === "reset"
      ? "请使用以下 6 位验证码重置密码，<strong>10 分钟</strong>内有效。"
      : "请使用以下 6 位验证码完成注册，<strong>10 分钟</strong>内有效。";

  return `<!DOCTYPE html>
<html lang="zh-CN">
<body style="margin:0;padding:40px 16px;background:#fafafa;font-family:sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
    <table width="480" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:12px;overflow:hidden;">
      <tr><td style="background:#f97316;padding:24px 32px;">
        <span style="color:#fff;font-size:20px;font-weight:700;">${fromName}</span>
      </td></tr>
      <tr><td style="padding:32px;">
        <h2 style="margin:0 0 8px;font-size:18px;color:#18181b;">${title}</h2>
        <p style="margin:0 0 24px;color:#71717a;font-size:14px;">${body}</p>
        <div style="background:#fff7ed;border:2px solid #f97316;border-radius:10px;padding:20px;text-align:center;">
          <span style="font-size:32px;font-weight:800;letter-spacing:8px;color:#ea580c;font-family:monospace;">${code}</span>
        </div>
        <p style="margin:24px 0 0;color:#a1a1aa;font-size:12px;">如非本人操作，请忽略此邮件。</p>
      </td></tr>
    </table>
  </td></tr></table>
</body></html>`;
}

async function sendCodeEmail(
  email: string,
  code: string,
  purpose: "register" | "reset"
): Promise<boolean> {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3002";
  const fromName = process.env.EMAIL_FROM_NAME || "PixSell";
  const fromEmail = process.env.EMAIL_FROM || "noreply@pixsell.local";
  const subject =
    purpose === "reset"
      ? `${code} 是您的 ${fromName} 密码重置验证码`
      : `${code} 是您的 ${fromName} 注册验证码`;
  const html = buildHtml(code, siteUrl, fromName, purpose);
  const text =
    purpose === "reset"
      ? `您的 ${fromName} 密码重置验证码：${code}（10 分钟内有效）`
      : `您的 ${fromName} 注册验证码：${code}（10 分钟内有效）`;

  const resend = getResendClient();
  if (resend) {
    try {
      const { error } = await resend.emails.send({
        from: `${fromName} <${fromEmail}>`,
        to: email,
        subject,
        html,
        text,
      });
      if (!error) return true;
      console.error("[Resend]", error);
    } catch (err) {
      console.error("[Resend]", err);
    }
  }

  const transport = getSmtpTransport();
  if (transport) {
    try {
      await transport.sendMail({
        from: `"${fromName}" <${process.env.SMTP_USER}>`,
        to: email,
        subject,
        html,
        text,
      });
      return true;
    } catch (err) {
      console.error("[SMTP]", err);
    }
  }

  console.warn(`[Email] 未配置邮件服务，验证码 ${email}: ${code}`);
  return false;
}

export async function sendVerificationEmail(email: string, code: string) {
  return sendCodeEmail(email, code, "register");
}

export async function sendPasswordResetEmail(email: string, code: string) {
  return sendCodeEmail(email, code, "reset");
}
