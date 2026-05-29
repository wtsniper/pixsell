# PixSell 产品蓝图 v3

**项目路径：** `e:\work\pixsell`（独立仓库，与 AIGC Room 分离）  
**日期：** 2026-05-23  
**定位：** 中国跨境卖家 **Listing 视觉合规工作台**（非通用修图工具）

> 竞争策略详见 [07-competitive-moat.md](./07-competitive-moat.md)

---

## 一、产品一句话

**上传主图 → 中文风险报告（免费）→ 一键修复过审 → 多平台导出 —— 避免 suppress 丢流量。**

---

## 二、目标用户

| 维度 | 描述 |
|------|------|
| 人群 | 个人/小团队中国跨境卖家 |
| SKU | 10–500 |
| 平台 | Amazon 主战场 + TikTok Shop 次要 |
| 痛点 | 主图被静默替换、不懂规则、1688 货源图不能直接上 |
| 不服务 | 大品牌 ERP 客户（Hypotenuse/领星 territory） |

---

## 三、竞争定位

| 我们 | 竞品 |
|------|------|
| 中国卖家工作流 + 中文深度 | Pic1/IsoPeel 全球通用英文免费 |
| 过审保险（风险分 + 申诉包） | 竞品只给 pass/fail |
| OCR + 类目规则 + 1688 流水线 | 竞品只做 RGB + 尺寸 |
| Room 内容导流 | 纯工具站无 SEO 矩阵 |

---

## 四、技术架构

```
上传 / 1688 ZIP
    ↓
Sharp 像素检测 + OCR + 类目规则 → 风险分 + 中文报告（免费）
    ↓
积分扣费（过审才扣）→ Remove.bg 抠图 → Sharp 白底合成 → 多平台导出
    ↓
ASIN 档案 + 可选申诉 PDF
```

| 模块 | 技术 |
|------|------|
| 像素检测 | Sharp |
| OCR | Tesseract / PaddleOCR / 云 API |
| 抠图 | Remove.bg / RMBG |
| 存储 | 本地 / Cloudflare R2 |
| 账户/支付 | JWT + Prisma + Stripe |
| 批量队列 | Upstash QStash（Phase 2） |

---

## 五、定价（v3 修订）

| 操作 | 价格 |
|------|------|
| 检测 + 风险分 | **免费无限** |
| 修复 + Amazon 2000² | 1 积分 |
| 修复 + Amazon + TTS 全平台包 | 2 积分 |
| 加购 100 积分 | ¥49 |
| 加购 500 积分 | ¥199 |
| Pro 订阅 | ¥99/月（200 积分 + 申诉包） |
| Business | ¥399/月（1000 积分 + 批量） |

**原则：** 失败退还积分；不叫 Token，叫积分。

---

## 六、开发里程碑

### 已完成 ✅

- Week 1：检测引擎 + `/check` + 落地页
- Week 2：账户 + 积分 + 修复 pipeline + 存储

### Phase 1（Week 3–5）— 当前

- [ ] 检测永久免费无限
- [ ] Suppression 风险分（0–100）
- [ ] OCR 文字/水印检测
- [ ] Amazon + TTS 双平台导出
- [ ] 类目规则（鞋/服/3C/通用）
- [ ] Remove.bg 生产配置
- [ ] 定价页更新 + Stripe

### Phase 2（Week 6–10）

- [ ] 批量 SKU 审计（ZIP/CSV）
- [ ] 整改申诉包 PDF
- [ ] ASIN 合规档案
- [ ] 1688 货源图流水线
- [ ] 假 badge 检测

### Phase 3（Week 11–16）

- [ ] 拒审反馈闭环 + 类目拒审率库
- [ ] 规则变更预警
- [ ] 微信 Bot
- [ ] ERP API / 白标
- [ ] Room 案例库 SEO 50 篇

---

## 七、与 AIGC Room 关系

- **代码：** 完全独立 `e:\work\pixsell`
- **导流：** Room 发 cross-border / listing 合规文章 → PixSell 免费检测
- **内容协同：** 违规案例库、类目手册、知产导流

---

## 八、文档索引

| 文档 | 内容 |
|------|------|
| [06-product-blueprint.md](./06-product-blueprint.md) | 本文件 — 产品总览 |
| [07-competitive-moat.md](./07-competitive-moat.md) | 竞争壁垒 + Phase 路线图 |
