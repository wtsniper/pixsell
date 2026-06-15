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

## 5. Stripe 收费

### 5.1 创建 Product / Price

| 套餐 | Stripe 类型 | 建议价 | 环境变量 |
|------|-------------|--------|----------|
| 100 积分 | One-time | ¥49 | `STRIPE_PRICE_CREDITS_100` |
| 500 积分 | One-time | ¥199 | `STRIPE_PRICE_CREDITS_500` |
| Pro | Monthly | ¥99 | `STRIPE_PRICE_PRO` |
| Business | Monthly | ¥399 | `STRIPE_PRICE_BUSINESS` |
| SKU 审计包 | One-time | ¥199 | `STRIPE_PRICE_SKU_AUDIT` |

### 5.2 Vercel 环境变量

```
STRIPE_SECRET_KEY=sk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...
STRIPE_PRICE_CREDITS_100=price_...
（其余 Price ID 同上）
ALLOW_DEV_PAYMENTS=false
```

### 5.3 Webhook

- URL：`https://pixsell.aigcroom.shop/api/payments/webhook`
- 事件：
  - `checkout.session.completed` — 首次购买 / 订阅开通
  - `invoice.paid` — 订阅月续费加积分
  - `customer.subscription.deleted` — 取消订阅降级

### 5.4 测试

1. Stripe **Test mode** + 卡号 `4242 4242 4242 4242`
2. 登录 → `/pricing` → 购买 100 积分
3. 确认 `/account` 积分增加
4. 切换 **Live mode** 密钥

---

## 6. 上线前检查清单

- [ ] `SESSION_SECRET` 已换随机值
- [ ] `ALLOW_DEV_PAYMENTS=false`
- [ ] `NEXT_PUBLIC_SITE_URL` 正确
- [ ] Neon 有表、注册可用
- [ ] R2 已配，修复图可下载
- [ ] Stripe Test 支付通过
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
