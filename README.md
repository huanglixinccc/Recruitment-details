# 招聘可视化看板

基于 React 的招聘 Kanban 看板，通过 `test-demo` 后端 API 读写飞书 Bitable 候选人数据。

- 设计规格：[`docs/superpowers/specs/2026-06-12-recruitment-dashboard-design.md`](docs/superpowers/specs/2026-06-12-recruitment-dashboard-design.md)
- 实现计划：[`docs/superpowers/plans/2026-06-12-recruitment-dashboard.md`](docs/superpowers/plans/2026-06-12-recruitment-dashboard.md)

## 本地开发

```bash
# 1. 启动 test-demo 后端（在 ../test-demo 目录）
cd ../test-demo && npm run dev

# 2. 启动前端
cd ../Recruitment-details
npm install
npm run dev
```

前端默认通过 Vite proxy 将 `/api` 转发到 `http://localhost:3100`。

## 部署到 OSS

1. test-demo 部署在 `https://recruit.hlxcccc.asia`（飞书 webhook：`/webhook/feishu`）
2. 服务器 `.env` 配置 `DASHBOARD_CORS_ORIGINS=https://hlxcccc.asia`
3. 构建前端（`.env.production` 中 `VITE_API_BASE_URL` 填 API 根地址，**不是** webhook 路径）：

```bash
npm run build
```

4. 将 `dist/` **目录内容**上传到 OSS 的 `recruit/0.1/` 路径（与 `VITE_BASE_PATH` 一致），不是 bucket 根目录
5. 将 OSS URL 配置到飞书网页应用（自行完成）

## 功能

- Kanban 看板：7 列展示候选人招聘阶段
- 拖拽改状态，写回飞书 Bitable
- 顶部漏斗统计 + 职位/时间/姓名筛选
- 详情抽屉：基本信息 + 流程时间轴 + 面试记录
- 30 秒自动轮询刷新
- 详情抽屉一键创建飞书视频会议链接（复制邀请信息到剪贴板）

### 创建飞书会议链接

在候选人详情 → 面试记录中点击「创建飞书会议链接」。需先在 Bitable Interview 表填写：

- `interviewTime`（面试时间）
- `interviewerName`（面试官姓名）
- `interviewerOpenId`（面试官 open_id）

飞书应用需开通 `vc:reserve` 权限。
