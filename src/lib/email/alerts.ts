import { getResendClient, getSmtpTransport } from "./core";

async function sendHtmlEmail(to: string, subject: string, html: string, text: string) {
  const fromName = process.env.EMAIL_FROM_NAME || "PixSell";
  const fromEmail = process.env.EMAIL_FROM || "noreply@pixsell.local";

  const resend = getResendClient();
  if (resend) {
    const { error } = await resend.emails.send({ from: `${fromName} <${fromEmail}>`, to, subject, html, text });
    if (!error) return true;
  }

  const transport = getSmtpTransport();
  if (transport) {
    await transport.sendMail({
      from: `"${fromName}" <${process.env.SMTP_USER}>`,
      to,
      subject,
      html,
      text,
    });
    return true;
  }

  console.warn(`[Email Alert] ${to}: ${subject}`);
  return process.env.NODE_ENV === "development";
}

export async function sendRuleChangeAlertEmail(
  email: string,
  title: string,
  summary: string,
  version: string
) {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3002";
  const subject = `[PixSell] 规则更新 ${version}：${title}`;
  const html = `<p>Amazon 主图合规规则已更新至 <strong>${version}</strong>。</p>
<p><strong>${title}</strong></p><p>${summary}</p>
<p><a href="${siteUrl}/archive">建议重新检测存量主图 →</a></p>`;
  const text = `规则更新 ${version}: ${title}. ${summary}`;
  return sendHtmlEmail(email, subject, html, text);
}
