# 招聘可视化看板 — 设计规格

> 日期：2026-06-12  
> 状态：已批准（方案 1）  
> 关联项目：`Recruitment-details`（前端）+ `test-demo`（后端 API 扩展）

## 背景

`test-demo`（recruit-agent）已实现飞书招聘 Agent 后端：简历解析入库、面试通知、面评回写、候选人状态自动推进。数据存储在飞书多维表格（Candidate / Interview / Referral / JobDescription）。

本次在 `Recruitment-details` 新建可视化招聘看板，让 HR 能一眼看清每个候选人的流程阶段，并可在页面内修改状态。构建产物发布到 OSS，最终由用户自行嵌入飞书应用。

## 目标

- 以 Kanban 看板展示候选人当前招聘阶段
- 支持拖拽或操作修改 `status`，写回飞书 Bitable
- 顶部展示招聘漏斗统计，支持按职位、时间段、姓名筛选
- 点击候选人卡片打开详情抽屉：基本信息 + 流程时间轴 + 关联面试记录
- MVP 不做鉴权，API 预留扩展点

## 非目标（MVP）

- 飞书 JSSDK 身份鉴权（用户自行完成飞书嵌入）
- 页面内安排面试（仍在 Bitable Interview 表操作）
- 内推信息展示
- 简历在线预览
- 批量操作

## 架构决策

| 决策项 | 选择 |
|--------|------|
| 整体方案 | 方案 1：双仓库松耦合 |
| 前端部署 | OSS 静态托管 React SPA |
| 数据读写 | 扩展 `test-demo` 新增 `/api/dashboard/*` REST API |
| UI 形态 | Kanban 主视图 + 详情抽屉（时间轴） |
| 权限 | MVP 无鉴权，靠链接保密 |
| 技术栈 | React + Vite + TypeScript |
| MVP 范围 | 看板 + 筛选 + 漏斗统计 |

### 默认 UI 约定（用户未明确时采用）

- 「淘汰」为独立灰色列，默认展示（不折叠）
- 「入职」列默认展示
- 后端 API 改动在 `test-demo` 仓库，不在 `Recruitment-details` 起 proxy

## 系统架构

```
┌─────────────────────┐         HTTPS          ┌──────────────────────────┐
│  OSS 静态 SPA       │ ──────────────────────► │  test-demo 服务器         │
│  Recruitment-details│                         │  /api/dashboard/*        │
└─────────────────────┘                         └───────────┬──────────────┘
                                                            │
                                                            ▼
                                                ┌──────────────────────────┐
                                                │  飞书 Bitable             │
                                                │  Candidate / Interview    │
                                                └───────────┬──────────────┘
                                                            │ webhook
                                                            ▼
                                                ┌──────────────────────────┐
                                                │  现有事件链               │
                                                │  面试通知 / 状态推进等     │
                                                └──────────────────────────┘
```

## 候选人状态模型

与 `test-demo/src/feishu/bitable.ts` 保持一致：

```
待筛选 → 初筛通过 → 技术面 → HR面 → Offer → 入职
                                          ↘ 淘汰（任意阶段可进入）
```

Kanban 列（7 列）：`待筛选` | `初筛通过` | `技术面` | `HR面` | `Offer` | `入职` | `淘汰`（灰色）

修改 `status` 通过 API 写 Bitable → 触发 `drive.file.bitable_record_changed_v1` webhook → 现有 `CandidateStatusChanged` 事件链（如 `ensureInterviewShell` 自动创建 Interview 行）。

## 后端 API 设计（test-demo 扩展）

### 路由

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/dashboard/candidates` | 候选人列表 |
| GET | `/api/dashboard/candidates/:recordId` | 候选人详情（含面试记录） |
| PATCH | `/api/dashboard/candidates/:recordId/status` | 修改 status |
| GET | `/api/dashboard/funnel` | 漏斗统计 |

### 查询参数（candidates / funnel 共用）

| 参数 | 类型 | 说明 |
|------|------|------|
| `position` | string | 职位模糊匹配 |
| `startTime` | number | 创建时间下限（epoch ms） |
| `endTime` | number | 创建时间上限（epoch ms） |
| `search` | string | 姓名模糊匹配 |

### 响应结构

**GET /api/dashboard/candidates**

```json
{
  "items": [
    {
      "recordId": "recxxx",
      "candidateId": "cand-uuid",
      "name": "张三",
      "position": "前端工程师",
      "phone": "138...",
      "email": "a@b.com",
      "skills": ["React", "TypeScript"],
      "resumeSource": "飞书机器人",
      "resumeUrl": "https://...",
      "status": "技术面",
      "matchScore": 85,
      "priority": "高",
      "createdAt": 1718000000000
    }
  ]
}
```

**GET /api/dashboard/candidates/:recordId**

```json
{
  "candidate": { "...同上..." },
  "interviews": [
    {
      "recordId": "recyyy",
      "interviewId": "int-uuid",
      "interviewerName": "李四",
      "interviewTime": 1718100000000,
      "interviewStatus": "待面评",
      "reviewResult": null,
      "reviewContent": ""
    }
  ]
}
```

**PATCH /api/dashboard/candidates/:recordId/status**

请求：`{ "status": "HR面" }`  
响应：`{ "ok": true, "status": "HR面" }`  
校验：status 必须是 `CANDIDATE_STATUS_VALUES` 之一。

**GET /api/dashboard/funnel**

```json
{
  "resume": 42,
  "screen": 28,
  "interview": 15,
  "offer": 3,
  "onboard": 1
}
```

### CORS

新增环境变量 `DASHBOARD_CORS_ORIGINS`（逗号分隔，默认 `*`）。  
允许 `GET, PATCH, OPTIONS`，允许 `Content-Type` 头。

### 错误处理

| 状态码 | 场景 |
|--------|------|
| 400 | 非法 status、缺少 body |
| 404 | recordId 不存在 |
| 500 | Bitable API 失败 |

## 前端设计（Recruitment-details）

### 目录结构

```
src/
├── api/client.ts           # fetch 封装
├── types/candidate.ts      # 类型定义（对齐 bitable.ts）
├── components/
│   ├── FunnelBar.tsx       # 顶部漏斗条
│   ├── FilterBar.tsx       # 筛选栏
│   ├── KanbanBoard.tsx     # Kanban 容器 + 拖拽
│   ├── KanbanColumn.tsx    # 单列
│   ├── CandidateCard.tsx   # 候选人卡片
│   └── CandidateDrawer.tsx # 详情抽屉
├── hooks/useCandidates.ts  # 数据 + 轮询
├── constants/status.ts     # 状态列定义、颜色
├── App.tsx
└── main.tsx
```

### 页面布局

```
┌─────────────────────────────────────────────────────────────┐
│  漏斗：简历 42 → 初筛 28 → 面试 15 → Offer 3 → 入职 1        │
├─────────────────────────────────────────────────────────────┤
│  [职位筛选] [时间段] [姓名搜索]              [刷新] 上次更新: xx │
├─────────────────────────────────────────────────────────────┤
│ 待筛选 │初筛通过│ 技术面 │ HR面  │ Offer │ 入职  │ 淘汰(灰) │
│ [卡片] │ [卡片] │ [卡片] │       │       │       │          │
│ [卡片] │        │        │       │       │       │          │
└─────────────────────────────────────────────────────────────┘
```

### 交互

- **拖拽卡片**到另一列 → 调用 PATCH status → 乐观更新 UI → 失败回滚
- **点击卡片** → 打开右侧抽屉，加载详情（含面试列表）
- **筛选变更** → 重新请求 candidates + funnel
- **自动轮询** 30 秒刷新列表
- **手动刷新** 按钮立即拉取

### 环境变量

| 变量 | 说明 |
|------|------|
| `VITE_API_BASE_URL` | test-demo 服务器地址，如 `https://api.example.com` |

### 依赖

- `@dnd-kit/core` + `@dnd-kit/sortable` — Kanban 拖拽
- 无 UI 框架（手写 CSS，保持轻量，适配飞书 iframe）

## OSS 部署

```bash
cd Recruitment-details
VITE_API_BASE_URL=https://<test-demo域名> npm run build
# 上传 dist/ 到 OSS，开启静态网站托管
```

用户自行将 OSS URL 配置到飞书网页应用 / 小组件。

## 测试策略

### test-demo

- 单元测试：dashboard handler 逻辑（mock BitableTables）
- 校验 status 合法性、筛选参数解析、漏斗计算复用 `computeFunnel`

### Recruitment-details

- 组件测试（可选 MVP）：FunnelBar 渲染、status 常量
- 手动验证：拖拽改状态 → Bitable 更新 → webhook 触发

## 安全说明

MVP 无鉴权。`DASHBOARD_CORS_ORIGINS` 建议生产环境设为 OSS 域名。  
后续可扩展：飞书 JSSDK 获取 `open_id` → 后端白名单校验。

## 开放问题（已关闭）

| 问题 | 决定 |
|------|------|
| 架构方案 | 方案 1 双仓库松耦合 |
| UI 形态 | Kanban + 详情抽屉 |
| 权限 | MVP 无鉴权 |
| 技术栈 | React + Vite + TS |
| MVP 范围 | 看板 + 筛选 + 漏斗 |
| 淘汰列 | 独立灰色列，默认展示 |
| API 位置 | 改 test-demo 仓库 |
