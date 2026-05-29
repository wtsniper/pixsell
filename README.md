# PixSell

跨境卖家 **Amazon 主图合规检测与修复** 工具。独立项目，与 [AIGC Room](https://aigcroom.shop) 分离。

## 功能

- **Week 1** — Amazon 主图合规检测（白底、产品占比、尺寸）
- **Week 2** — 注册登录、积分系统、一键白底修复、下载 2000×2000 主图
- **Phase 1（进行中）** — 风险分、OCR、双平台导出、类目规则 — 见 [docs/07-competitive-moat.md](./docs/07-competitive-moat.md)

## 快速开始

```bash
cd e:\work\pixsell
npm install
cp .env.example .env   # 已有 .env 可跳过
npm run db:push
npm run dev
```

- 首页：http://localhost:3000
- 检测/修复：http://localhost:3000/check
- 注册送 **10 积分**（1 积分 = 修复 1 张）

## 环境变量

| 变量 | 说明 |
|------|------|
| `DATABASE_URL` | SQLite 默认 `file:./dev.db` |
| `SESSION_SECRET` | JWT 会话密钥 |
| `STORAGE_LOCAL_DIR` | 本地图片存储目录，默认 `storage` |
| `REMOVEBG_API_KEY` | 可选，配置后使用 Remove.bg 抠图 |
| `R2_*` | 可选，Cloudflare R2 生产存储 |

## 技术栈

- Next.js 16 + TypeScript + Tailwind CSS 4
- Prisma 5 + SQLite（本地）/ PostgreSQL（生产可切换）
- Sharp（合规检测 + 白底合成）
- bcrypt + JWT 会话
- @aws-sdk/client-s3（R2 兼容）

## 项目结构

```
src/
  app/
    check/          # 检测 + 修复页
    login/ register/ account/
    api/
      auth/         # 登录注册
      compliance/   # 免费检测
      fix/          # 积分修复
      files/        # 本地下载
  lib/
    compliance/     # 检测引擎
    fix/            # 抠图 + 白底合成
    credits.ts      # 积分扣费/退还
    storage/        # 本地 / R2
prisma/schema.prisma
docs/06-product-blueprint.md
```

## 积分规则

| 操作 | 积分 |
|------|------|
| 合规检测 | 0（免费） |
| 白底修复 + 2000×2000 导出 | 1 |
| 注册赠送 | 10 |
| 修复失败 | 自动退还 |

## License

Private
