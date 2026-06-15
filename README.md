# PixSell

跨境卖家 **Amazon 主图合规检测与修复** 工具。  
线上地址：**https://pixsell.aigcroom.shop**

独立项目，与 [AIGC Room](https://aigcroom.shop) 分离。

## 功能

- 免费合规检测 + Suppress 风险评分（OCR、白底、占比、尺寸）
- 积分制白底修复，导出 Amazon 2000² / TikTok Shop 800²
- 批量 ZIP 审计、1688 直链、矩阵裂变、ASIN 档案、申诉 PDF
- B2B API（Business 订阅）

## 快速开始（本地）

```bash
npm install
cp .env.example .env
npm run db:push
npm run dev
```

- 检测/修复：http://localhost:3002/check
- 注册送 **10 积分**

## 生产部署

详见 **[docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md)**（Neon、R2、Resend、Stripe 配置清单）

## 测试

```bash
npm run test:all
```

## License

Private
