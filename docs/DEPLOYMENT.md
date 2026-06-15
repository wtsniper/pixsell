# PixSell 生产部署指南

站点：**https://pixsell.aigcroom.shop**

---

## 1. Vercel 部署

1. Import GitHub 仓库 `wtsniper/pixsell`
2. 域名：`pixsell.aigcroom.shop`（CNAME → Vercel 提供的地址）
3. 环境变量见 `.env.example`
4. 每次 push `main` 自动部署；构建时会执行 `prisma db push` 建表

---

## 2. Neon PostgreSQL

1. [console.neon.tech](https://console.neon.tech) 创建项目 `pixsell`
2. Connect → **Pooled connection** → 复制连接串
3. 填入 Vercel `DATABASE_URL`

---

## 3. 邮件（Resend）

1. [resend.com](https://resend.com) 使用已验证的 `aigcroom.shop` 域名
2. Vercel 添加：
   - `RESEND_API_KEY`
   - `EMAIL_FROM=send@aigcroom.shop`
   - `EMAIL_FROM_NAME=PixSell`

---

## 4. Cloudflare R2（图片存储）

1. Cloudflare Dashboard → R2 → Create bucket（如 `pixsell`）
2. 创建 API Token（Object Read & Write）
3. 开启 Public access 或绑定自定义域名
4. Vercel 填写 `R2_ACCOUNT_ID`、`R2_ACCESS_KEY_ID`、`R2_SECRET_ACCESS_KEY`、`R2_BUCKET`、`R2_PUBLIC_URL`

> 不配 R2 时修复/档案图片在 Vercel 重新部署后可能丢失。

---

## 5. PayPal 收费（推荐，大陆个人可用）

### 5.1 注册 PayPal 开发者

1. 登录 [developer.paypal.com](https://developer.paypal.com)
2. **Apps & Credentials** → Create App（Sandbox 先测）
3. 复制 **Client ID** 和 **Secret**

### 5.2 Vercel 环境变量

```
PAYPAL_CLIENT_ID=你的Client ID
PAYPAL_CLIENT_SECRET=你的Secret
PAYPAL_MODE=sandbox
PAYPAL_CURRENCY=USD
ALLOW_DEV_PAYMENTS=false
```

上线后把 `PAYPAL_MODE` 改为 `live`，并换成 Live 应用的密钥。

### 5.3 美元定价（自动）

| 套餐 | 人民币展示 | PayPal 扣款 |
|------|------------|-------------|
| 100 积分 | ¥49 | $6.99 |
| 500 积分 | ¥199 | $27.99 |
| Pro（30 天） | ¥99 | $13.99 |
| Business（30 天） | ¥399 | $54.99 |
| SKU 审计包 | ¥199 | $27.99 |

> Pro/Business 通过 PayPal 为**一次性购买 30 天权益**，到期需再次购买（暂无自动续费）。

### 5.4 测试流程

1. Sandbox 模式 + PayPal 沙盒买家账号
2. 登录 pixsell → `/pricing` → 购买 100 积分
3. 跳转 PayPal 批准 → 回到定价页自动确认
4. `/account` 查看积分是否增加
5. 通过后切换 Live 密钥

---

## 5b. Stripe 收费（可选，需海外主体）

配置 `STRIPE_*` 且**未配置 PayPal** 时启用。Webhook 见原 Stripe 文档。

---
## 6. 上线前检查清单

- [ ] `SESSION_SECRET` 已换随机值
- [ ] `ALLOW_DEV_PAYMENTS=false`
- [ ] `NEXT_PUBLIC_SITE_URL` 正确
- [ ] Neon 有表、注册可用
- [ ] R2 已配，修复图可下载
- [ ] PayPal Sandbox 支付通过（或 Stripe）
- [ ] `/privacy` `/terms` 可访问

---

## 7. 创建管理员

本地连生产库（慎用）或 Vercel CLI：

```bash
ADMIN_EMAIL=you@example.com ADMIN_PASSWORD=xxx node scripts/create-admin.mjs
```

管理员无限积分，可测全功能。

---

## 8. 从 AIGC Room 导流

在 aigcroom.shop 添加链接：

**https://pixsell.aigcroom.shop/check**
