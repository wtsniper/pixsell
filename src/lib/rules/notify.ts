import { sendRuleChangeAlertEmail } from "@/lib/email/alerts";
import { RULE_CHANGELOG, CURRENT_RULE_VERSION } from "@/lib/rules/version";
import { prisma } from "@/lib/prisma";

export async function seedRuleVersions() {
  for (const entry of RULE_CHANGELOG) {
    await prisma.ruleVersionLog.upsert({
      where: { version: entry.version },
      create: {
        version: entry.version,
        title: entry.title,
        summary: entry.summary,
        active: entry.version === CURRENT_RULE_VERSION,
      },
      update: {
        title: entry.title,
        summary: entry.summary,
        active: entry.version === CURRENT_RULE_VERSION,
      },
    });
  }
}

export async function getRuleChangelog() {
  await seedRuleVersions();
  return prisma.ruleVersionLog.findMany({ orderBy: { createdAt: "desc" } });
}

export async function notifyRuleChange(version: string) {
  const rule = await prisma.ruleVersionLog.findUnique({ where: { version } });
  if (!rule) return { notified: 0 };

  const users = await prisma.userSettings.findMany({
    where: { ruleAlertEmail: true },
    include: { user: { select: { email: true } } },
  });

  let notified = 0;
  for (const u of users) {
    const ok = await sendRuleChangeAlertEmail(u.user.email, rule.title, rule.summary, version);
    if (ok) notified++;
  }
  return { notified };
}
