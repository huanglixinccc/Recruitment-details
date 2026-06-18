# 招聘可视化看板 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 构建 OSS 可部署的招聘 Kanban 看板（Recruitment-details），通过 test-demo 新增 REST API 读写飞书 Bitable 候选人数据。

**Architecture:** 双仓库松耦合。test-demo 扩展 `/api/dashboard/*` 路由复用 `BitableTables` + `computeFunnel`/`filterCandidates`；Recruitment-details 为 React SPA，拖拽改状态写回 API，由现有 webhook 事件链处理后续自动化。

**Tech Stack:** React 18 + Vite 5 + TypeScript, @dnd-kit, Express (test-demo), Vitest + supertest

**Spec:** [`docs/superpowers/specs/2026-06-12-recruitment-dashboard-design.md`](../specs/2026-06-12-recruitment-dashboard-design.md)

---

## 文件结构总览

### test-demo（`../test-demo`）

| 文件 | 职责 |
|------|------|
| `src/api/dashboard/types.ts` | API 请求/响应类型、查询参数解析 |
| `src/api/dashboard/handlers.ts` | 列表/详情/改状态/漏斗业务逻辑 |
| `src/api/dashboard/router.ts` | Express 路由注册 |
| `src/config/env.ts` | 新增 `DASHBOARD_CORS_ORIGINS` |
| `src/app.ts` | 挂载 dashboard router + CORS 中间件 |
| `tests/api/dashboard.handlers.test.ts` | handler 单元测试 |
| `tests/api/dashboard.router.test.ts` | 路由集成测试 |

### Recruitment-details（本仓库）

| 文件 | 职责 |
|------|------|
| `package.json` / `vite.config.ts` / `tsconfig.json` | 项目脚手架 |
| `src/types/candidate.ts` | 前后端对齐的类型 |
| `src/constants/status.ts` | Kanban 列定义 |
| `src/api/client.ts` | HTTP 客户端 |
| `src/hooks/useCandidates.ts` | 数据获取 + 轮询 + 改状态 |
| `src/components/*.tsx` | UI 组件 |
| `src/App.tsx` / `src/main.tsx` / `src/index.css` | 入口与样式 |

---

## Part A — test-demo 后端 API

### Task 1: Dashboard 查询参数解析与类型

**Files:**
- Create: `test-demo/src/api/dashboard/types.ts`
- Test: `test-demo/tests/api/dashboard.types.test.ts`

- [ ] **Step 1: Write the failing test**

```typescript
// tests/api/dashboard.types.test.ts
import { describe, it, expect } from "vitest"
import { parseDashboardQuery } from "../../src/api/dashboard/types.js"

describe("parseDashboardQuery", () => {
  it("parses filter params from query string object", () => {
    expect(
      parseDashboardQuery({
        position: "前端",
        startTime: "1718000000000",
        endTime: "1719000000000",
        search: "张",
      }),
    ).toEqual({
      position: "前端",
      startTime: 1718000000000,
      endTime: 1719000000000,
      search: "张",
    })
  })

  it("returns empty filters when params missing", () => {
    expect(parseDashboardQuery({})).toEqual({})
  })

  it("ignores invalid startTime", () => {
    expect(parseDashboardQuery({ startTime: "abc" })).toEqual({})
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd ../test-demo && npm test -- tests/api/dashboard.types.test.ts`
Expected: FAIL — module not found

- [ ] **Step 3: Write minimal implementation**

```typescript
// src/api/dashboard/types.ts
export interface DashboardQuery {
  position?: string
  startTime?: number
  endTime?: number
  search?: string
}

export interface DashboardCandidateDto {
  recordId: string
  candidateId: string
  name: string | null
  position: string | null
  phone: string | null
  email: string | null
  skills: string[]
  resumeSource: string
  resumeUrl?: string | null
  status: string
  matchScore?: number | null
  priority?: string | null
  createdAt: number
}

export interface DashboardInterviewDto {
  recordId: string
  interviewId?: string
  interviewerName?: string
  interviewTime?: number
  interviewStatus?: string
  reviewResult?: string | null
  reviewContent?: string
}

export function parseDashboardQuery(
  q: Record<string, unknown>,
): DashboardQuery {
  const out: DashboardQuery = {}
  if (typeof q.position === "string" && q.position.trim()) {
    out.position = q.position.trim()
  }
  if (typeof q.search === "string" && q.search.trim()) {
    out.search = q.search.trim()
  }
  const start = Number(q.startTime)
  if (Number.isFinite(start) && start > 0) out.startTime = start
  const end = Number(q.endTime)
  if (Number.isFinite(end) && end > 0) out.endTime = end
  return out
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd ../test-demo && npm test -- tests/api/dashboard.types.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
cd ../test-demo
git add src/api/dashboard/types.ts tests/api/dashboard.types.test.ts
git commit -m "feat(dashboard): add query parsing and DTO types"
```

---

### Task 2: Dashboard handlers（列表 / 详情 / 改状态 / 漏斗）

**Files:**
- Create: `test-demo/src/api/dashboard/handlers.ts`
- Test: `test-demo/tests/api/dashboard.handlers.test.ts`

- [ ] **Step 1: Write the failing test**

```typescript
// tests/api/dashboard.handlers.test.ts
import { describe, it, expect, vi } from "vitest"
import {
  listCandidates,
  getCandidateDetail,
  updateCandidateStatus,
  getFunnel,
} from "../../src/api/dashboard/handlers.js"
import type { BitableTables, BitableRecord, CandidateFields, InterviewFields } from "../../src/feishu/bitable.js"

function mockBitable(overrides: Partial<BitableTables> = {}): BitableTables {
  return {
    listAllCandidates: vi.fn().mockResolvedValue([]),
    getCandidate: vi.fn(),
    updateCandidate: vi.fn().mockResolvedValue(undefined),
    findInterviewsByCandidateId: vi.fn().mockResolvedValue([]),
    ...overrides,
  } as unknown as BitableTables
}

const sampleRecord: BitableRecord<CandidateFields> = {
  record_id: "rec1",
  fields: {
    candidateId: "c1",
    name: "张三",
    position: "前端",
    phone: null,
    email: null,
    skills: ["React"],
    resumeSource: "飞书机器人",
    status: "技术面",
    createdAt: 1000,
  },
}

describe("dashboard handlers", () => {
  it("listCandidates filters by search name", async () => {
    const bitable = mockBitable({
      listAllCandidates: vi.fn().mockResolvedValue([
        sampleRecord,
        { record_id: "rec2", fields: { ...sampleRecord.fields, name: "李四", candidateId: "c2" } },
      ]),
    })
    const items = await listCandidates(bitable, { search: "张" })
    expect(items).toHaveLength(1)
    expect(items[0].name).toBe("张三")
  })

  it("updateCandidateStatus rejects invalid status", async () => {
    const bitable = mockBitable()
    await expect(
      updateCandidateStatus(bitable, "rec1", "无效状态"),
    ).rejects.toThrow("Invalid status")
  })

  it("updateCandidateStatus writes to bitable", async () => {
    const updateCandidate = vi.fn().mockResolvedValue(undefined)
    const bitable = mockBitable({ updateCandidate })
    await updateCandidateStatus(bitable, "rec1", "HR面")
    expect(updateCandidate).toHaveBeenCalledWith("rec1", { status: "HR面" })
  })

  it("getFunnel returns computeFunnel result", async () => {
    const bitable = mockBitable({
      listAllCandidates: vi.fn().mockResolvedValue([sampleRecord]),
    })
    const funnel = await getFunnel(bitable, {})
    expect(funnel.resume).toBe(1)
    expect(funnel.interview).toBe(1)
  })

  it("getCandidateDetail includes interviews", async () => {
    const bitable = mockBitable({
      getCandidate: vi.fn().mockResolvedValue(sampleRecord),
      findInterviewsByCandidateId: vi.fn().mockResolvedValue([
        {
          record_id: "int1",
          fields: { interviewId: "i1", interviewerName: "王五", interviewStatus: "待面评" } as InterviewFields,
        },
      ]),
    })
    const detail = await getCandidateDetail(bitable, "rec1")
    expect(detail.candidate.name).toBe("张三")
    expect(detail.interviews).toHaveLength(1)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd ../test-demo && npm test -- tests/api/dashboard.handlers.test.ts`
Expected: FAIL

- [ ] **Step 3: Write minimal implementation**

```typescript
// src/api/dashboard/handlers.ts
import type { BitableTables, BitableRecord, CandidateFields } from "../../feishu/bitable.js"
import { computeFunnel, filterCandidates } from "../../agents/analytics/funnel.js"
import {
  CANDIDATE_STATUS_VALUES,
  isCandidateStatus,
  normalizeBitableFieldValue,
  normalizeBitableTimestamp,
} from "../../feishu/bitableFields.js"
import type { DashboardCandidateDto, DashboardInterviewDto, DashboardQuery } from "./types.js"

function toCandidateDto(record: BitableRecord<CandidateFields>): DashboardCandidateDto {
  const f = record.fields
  return {
    recordId: record.record_id,
    candidateId: normalizeBitableFieldValue(f.candidateId) ?? "",
    name: normalizeBitableFieldValue(f.name) ?? null,
    position: normalizeBitableFieldValue(f.position) ?? null,
    phone: normalizeBitableFieldValue(f.phone) ?? null,
    email: normalizeBitableFieldValue(f.email) ?? null,
    skills: Array.isArray(f.skills) ? f.skills.map(String) : [],
    resumeSource: normalizeBitableFieldValue(f.resumeSource) ?? "",
    resumeUrl: f.resumeUrl ?? null,
    status: normalizeBitableFieldValue(f.status) ?? "待筛选",
    matchScore: f.matchScore ?? null,
    priority: (f.priority as string | null) ?? null,
    createdAt:
      normalizeBitableTimestamp(f.createdAt) ??
      normalizeBitableTimestamp(record.created_time) ??
      0,
  }
}

function applySearch(
  records: BitableRecord<CandidateFields>[],
  search?: string,
): BitableRecord<CandidateFields>[] {
  if (!search?.trim()) return records
  const q = search.trim().toLowerCase()
  return records.filter((r) => {
    const name = (normalizeBitableFieldValue(r.fields.name) ?? "").toLowerCase()
    return name.includes(q)
  })
}

export async function listCandidates(
  bitable: BitableTables,
  query: DashboardQuery,
): Promise<DashboardCandidateDto[]> {
  const all = await bitable.listAllCandidates()
  const filtered = filterCandidates(all, {
    position: query.position ?? null,
    startTime: query.startTime,
    endTime: query.endTime,
  })
  return applySearch(filtered, query.search).map(toCandidateDto)
}

export async function getCandidateDetail(
  bitable: BitableTables,
  recordId: string,
): Promise<{ candidate: DashboardCandidateDto; interviews: DashboardInterviewDto[] }> {
  const record = await bitable.getCandidate(recordId)
  const candidate = toCandidateDto(record)
  const interviews = await bitable.findInterviewsByCandidateId(candidate.candidateId)
  return {
    candidate,
    interviews: interviews.map((r) => ({
      recordId: r.record_id,
      interviewId: normalizeBitableFieldValue(r.fields.interviewId),
      interviewerName: normalizeBitableFieldValue(r.fields.interviewerName),
      interviewTime: r.fields.interviewTime,
      interviewStatus: normalizeBitableFieldValue(r.fields.interviewStatus),
      reviewResult: normalizeBitableFieldValue(r.fields.reviewResult) ?? null,
      reviewContent: normalizeBitableFieldValue(r.fields.reviewContent) ?? "",
    })),
  }
}

export async function updateCandidateStatus(
  bitable: BitableTables,
  recordId: string,
  status: string,
): Promise<{ ok: true; status: string }> {
  if (!isCandidateStatus(status)) {
    throw new Error(`Invalid status: ${status}. Allowed: ${CANDIDATE_STATUS_VALUES.join(", ")}`)
  }
  await bitable.updateCandidate(recordId, { status })
  return { ok: true, status }
}

export async function getFunnel(
  bitable: BitableTables,
  query: DashboardQuery,
) {
  const all = await bitable.listAllCandidates()
  const filtered = filterCandidates(all, {
    position: query.position ?? null,
    startTime: query.startTime,
    endTime: query.endTime,
  })
  const searched = applySearch(filtered, query.search)
  return computeFunnel(searched)
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd ../test-demo && npm test -- tests/api/dashboard.handlers.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
cd ../test-demo
git add src/api/dashboard/handlers.ts tests/api/dashboard.handlers.test.ts
git commit -m "feat(dashboard): add list, detail, status update, funnel handlers"
```

---

### Task 3: Dashboard Express 路由 + CORS

**Files:**
- Create: `test-demo/src/api/dashboard/router.ts`
- Modify: `test-demo/src/config/env.ts`
- Modify: `test-demo/src/app.ts`
- Test: `test-demo/tests/api/dashboard.router.test.ts`

- [ ] **Step 1: Write the failing test**

```typescript
// tests/api/dashboard.router.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest"
import request from "supertest"
import express from "express"
import { createDashboardRouter } from "../../src/api/dashboard/router.js"
import type { BitableTables } from "../../src/feishu/bitable.js"

function makeApp(bitable: BitableTables) {
  const app = express()
  app.use(express.json())
  app.use("/api/dashboard", createDashboardRouter({ bitable }))
  return app
}

describe("dashboard router", () => {
  const bitable = {
    listAllCandidates: vi.fn().mockResolvedValue([]),
    getCandidate: vi.fn(),
    updateCandidate: vi.fn(),
    findInterviewsByCandidateId: vi.fn().mockResolvedValue([]),
  } as unknown as BitableTables

  it("GET /candidates returns items array", async () => {
    const res = await request(makeApp(bitable)).get("/api/dashboard/candidates")
    expect(res.status).toBe(200)
    expect(res.body.items).toEqual([])
  })

  it("PATCH /candidates/:id/status returns 400 for invalid status", async () => {
    const res = await request(makeApp(bitable))
      .patch("/api/dashboard/candidates/rec1/status")
      .send({ status: "不存在" })
    expect(res.status).toBe(400)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd ../test-demo && npm test -- tests/api/dashboard.router.test.ts`
Expected: FAIL

- [ ] **Step 3: Write router + wire into app**

```typescript
// src/api/dashboard/router.ts
import { Router, type Request, type Response, type NextFunction } from "express"
import type { BitableTables } from "../../feishu/bitable.js"
import { parseDashboardQuery } from "./types.js"
import {
  listCandidates,
  getCandidateDetail,
  updateCandidateStatus,
  getFunnel,
} from "./handlers.js"
import { logger } from "../../utils/logger.js"

export function createDashboardRouter(deps: { bitable: BitableTables }): Router {
  const router = Router()

  router.get("/candidates", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = parseDashboardQuery(req.query as Record<string, unknown>)
      const items = await listCandidates(deps.bitable, query)
      res.json({ items })
    } catch (err) {
      next(err)
    }
  })

  router.get("/candidates/:recordId", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const detail = await getCandidateDetail(deps.bitable, req.params.recordId)
      res.json(detail)
    } catch (err) {
      next(err)
    }
  })

  router.patch(
    "/candidates/:recordId/status",
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const status = req.body?.status
        if (typeof status !== "string") {
          res.status(400).json({ error: "Missing status in body" })
          return
        }
        const result = await updateCandidateStatus(deps.bitable, req.params.recordId, status)
        res.json(result)
      } catch (err) {
        if (err instanceof Error && err.message.startsWith("Invalid status")) {
          res.status(400).json({ error: err.message })
          return
        }
        next(err)
      }
    },
  )

  router.get("/funnel", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = parseDashboardQuery(req.query as Record<string, unknown>)
      const funnel = await getFunnel(deps.bitable, query)
      res.json(funnel)
    } catch (err) {
      next(err)
    }
  })

  router.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    logger.error({ err }, "dashboard.api.error")
    res.status(500).json({ error: "Internal server error" })
  })

  return router
}

export function dashboardCorsMiddleware(origins: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const origin = req.headers.origin
    const allowAll = origins.includes("*")
    const allowed = allowAll || (origin && origins.includes(origin))
    if (allowed) {
      res.setHeader("Access-Control-Allow-Origin", allowAll ? "*" : origin!)
      res.setHeader("Access-Control-Allow-Methods", "GET, PATCH, OPTIONS")
      res.setHeader("Access-Control-Allow-Headers", "Content-Type")
    }
    if (req.method === "OPTIONS") {
      res.sendStatus(204)
      return
    }
    next()
  }
}
```

在 `src/config/env.ts` 追加：

```typescript
dashboardCorsOrigins: optional("DASHBOARD_CORS_ORIGINS", "*")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean),
```

在 `src/app.ts` 的 `createWiredApp` 中，`app.get("/health")` 之前插入：

```typescript
import { createDashboardRouter, dashboardCorsMiddleware } from "./api/dashboard/router.js"

// 在 const app = express() 之后：
app.use(dashboardCorsMiddleware(deps.dashboardCorsOrigins ?? ["*"]))
app.use("/api/dashboard", createDashboardRouter({ bitable }))
```

同时 `AppDeps` 接口增加 `dashboardCorsOrigins?: string[]`，`server.ts` 传入 `env.dashboardCorsOrigins`。

- [ ] **Step 4: Run tests**

Run: `cd ../test-demo && npm test -- tests/api/dashboard`
Expected: ALL PASS

- [ ] **Step 5: Commit**

```bash
cd ../test-demo
git add src/api/dashboard/router.ts src/config/env.ts src/app.ts src/server.ts tests/api/dashboard.router.test.ts
git commit -m "feat(dashboard): expose REST API with CORS support"
```

---

## Part B — Recruitment-details 前端

### Task 4: 脚手架初始化

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`
- Create: `src/main.tsx`, `src/App.tsx`, `src/index.css`
- Create: `.env.example`

- [ ] **Step 1: Scaffold Vite React TS project**

Run:
```bash
cd /Users/huanglixin/Desktop/workspace/Recruitment-details
npm create vite@latest . -- --template react-ts
npm install @dnd-kit/core @dnd-kit/sortable @dnd-kit/utilities
```

- [ ] **Step 2: Configure vite proxy for local dev**

```typescript
// vite.config.ts
import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/api": {
        target: "http://localhost:3100",
        changeOrigin: true,
      },
    },
  },
})
```

- [ ] **Step 3: Create .env.example**

```env
VITE_API_BASE_URL=
# 留空则开发环境走 vite proxy；生产构建填 test-demo 域名
```

- [ ] **Step 4: Verify dev server starts**

Run: `npm run dev`
Expected: Vite starts on port 5173

- [ ] **Step 5: Commit**

```bash
git add .
git commit -m "chore: scaffold React+Vite+TS project with dnd-kit"
```

---

### Task 5: 类型定义与 API 客户端

**Files:**
- Create: `src/types/candidate.ts`
- Create: `src/constants/status.ts`
- Create: `src/api/client.ts`

- [ ] **Step 1: Define types aligned with backend DTOs**

```typescript
// src/types/candidate.ts
export type CandidateStatus =
  | "待筛选" | "初筛通过" | "技术面" | "HR面" | "Offer" | "入职" | "淘汰"

export interface Candidate {
  recordId: string
  candidateId: string
  name: string | null
  position: string | null
  phone: string | null
  email: string | null
  skills: string[]
  resumeSource: string
  resumeUrl?: string | null
  status: CandidateStatus
  matchScore?: number | null
  priority?: string | null
  createdAt: number
}

export interface Interview {
  recordId: string
  interviewId?: string
  interviewerName?: string
  interviewTime?: number
  interviewStatus?: string
  reviewResult?: string | null
  reviewContent?: string
}

export interface FunnelStats {
  resume: number
  screen: number
  interview: number
  offer: number
  onboard: number
}

export interface DashboardFilters {
  position?: string
  startTime?: number
  endTime?: number
  search?: string
}
```

```typescript
// src/constants/status.ts
import type { CandidateStatus } from "../types/candidate"

export const KANBAN_COLUMNS: CandidateStatus[] = [
  "待筛选", "初筛通过", "技术面", "HR面", "Offer", "入职", "淘汰",
]

export const STATUS_COLORS: Record<CandidateStatus, string> = {
  "待筛选": "#94a3b8",
  "初筛通过": "#60a5fa",
  "技术面": "#818cf8",
  "HR面": "#a78bfa",
  "Offer": "#34d399",
  "入职": "#10b981",
  "淘汰": "#9ca3af",
}
```

```typescript
// src/api/client.ts
import type { Candidate, DashboardFilters, FunnelStats, Interview } from "../types/candidate"

const BASE = import.meta.env.VITE_API_BASE_URL ?? ""

function qs(filters: DashboardFilters): string {
  const p = new URLSearchParams()
  if (filters.position) p.set("position", filters.position)
  if (filters.startTime) p.set("startTime", String(filters.startTime))
  if (filters.endTime) p.set("endTime", String(filters.endTime))
  if (filters.search) p.set("search", filters.search)
  const s = p.toString()
  return s ? `?${s}` : ""
}

export async function fetchCandidates(filters: DashboardFilters): Promise<Candidate[]> {
  const res = await fetch(`${BASE}/api/dashboard/candidates${qs(filters)}`)
  if (!res.ok) throw new Error(`fetchCandidates failed: ${res.status}`)
  const data = await res.json()
  return data.items
}

export async function fetchFunnel(filters: DashboardFilters): Promise<FunnelStats> {
  const res = await fetch(`${BASE}/api/dashboard/funnel${qs(filters)}`)
  if (!res.ok) throw new Error(`fetchFunnel failed: ${res.status}`)
  return res.json()
}

export async function fetchCandidateDetail(recordId: string): Promise<{
  candidate: Candidate
  interviews: Interview[]
}> {
  const res = await fetch(`${BASE}/api/dashboard/candidates/${recordId}`)
  if (!res.ok) throw new Error(`fetchCandidateDetail failed: ${res.status}`)
  return res.json()
}

export async function updateStatus(recordId: string, status: string): Promise<void> {
  const res = await fetch(`${BASE}/api/dashboard/candidates/${recordId}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  })
  if (!res.ok) throw new Error(`updateStatus failed: ${res.status}`)
}
```

- [ ] **Step 2: Commit**

```bash
git add src/types src/constants src/api
git commit -m "feat: add types, status constants, and API client"
```

---

### Task 6: useCandidates hook（数据 + 轮询 + 改状态）

**Files:**
- Create: `src/hooks/useCandidates.ts`

- [ ] **Step 1: Implement hook**

```typescript
// src/hooks/useCandidates.ts
import { useCallback, useEffect, useState } from "react"
import * as api from "../api/client"
import type { Candidate, DashboardFilters, FunnelStats } from "../types/candidate"

const POLL_MS = 30_000

export function useCandidates(initialFilters: DashboardFilters = {}) {
  const [filters, setFilters] = useState(initialFilters)
  const [candidates, setCandidates] = useState<Candidate[]>([])
  const [funnel, setFunnel] = useState<FunnelStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [lastUpdated, setLastUpdated] = useState<number | null>(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [items, stats] = await Promise.all([
        api.fetchCandidates(filters),
        api.fetchFunnel(filters),
      ])
      setCandidates(items)
      setFunnel(stats)
      setLastUpdated(Date.now())
    } catch (e) {
      setError(e instanceof Error ? e.message : "加载失败")
    } finally {
      setLoading(false)
    }
  }, [filters])

  useEffect(() => {
    refresh()
    const id = setInterval(refresh, POLL_MS)
    return () => clearInterval(id)
  }, [refresh])

  const moveCandidate = useCallback(
    async (recordId: string, newStatus: string) => {
      const prev = candidates
      setCandidates((cs) =>
        cs.map((c) => (c.recordId === recordId ? { ...c, status: newStatus as Candidate["status"] } : c)),
      )
      try {
        await api.updateStatus(recordId, newStatus)
      } catch (e) {
        setCandidates(prev)
        throw e
      }
    },
    [candidates],
  )

  return { candidates, funnel, filters, setFilters, loading, error, lastUpdated, refresh, moveCandidate }
}
```

- [ ] **Step 2: Commit**

```bash
git add src/hooks/useCandidates.ts
git commit -m "feat: add useCandidates hook with polling and optimistic updates"
```

---

### Task 7: FunnelBar + FilterBar 组件

**Files:**
- Create: `src/components/FunnelBar.tsx`
- Create: `src/components/FilterBar.tsx`

- [ ] **Step 1: Implement FunnelBar**

展示 5 个漏斗数字，带箭头连接。接收 `FunnelStats | null` 和 `loading`。

- [ ] **Step 2: Implement FilterBar**

包含：职位 input、开始/结束 date input（转 epoch ms）、姓名 search input、刷新按钮、上次更新时间。

- [ ] **Step 3: Commit**

```bash
git add src/components/FunnelBar.tsx src/components/FilterBar.tsx
git commit -m "feat: add funnel bar and filter bar components"
```

---

### Task 8: CandidateCard 组件

**Files:**
- Create: `src/components/CandidateCard.tsx`

- [ ] **Step 1: Implement card**

显示：姓名（大字）、职位、匹配分（如有）、优先级标签（高/中/低颜色区分）、来源标签。  
整个卡片可点击（onClick 回调）也可拖拽（dnd-kit handle）。

- [ ] **Step 2: Commit**

```bash
git add src/components/CandidateCard.tsx
git commit -m "feat: add candidate card component"
```

---

### Task 9: KanbanBoard 拖拽改状态

**Files:**
- Create: `src/components/KanbanColumn.tsx`
- Create: `src/components/KanbanBoard.tsx`

- [ ] **Step 1: Implement KanbanColumn**

每列标题 + 计数 badge + 颜色顶边（来自 `STATUS_COLORS`）。  
列内渲染属于该 `status` 的 `CandidateCard` 列表。  
「淘汰」列加 `dimmed` class（灰色背景）。

- [ ] **Step 2: Implement KanbanBoard with @dnd-kit**

- `DndContext` 包裹所有列
- 拖拽结束：`over.id` 为目标列 status → 调用 `moveCandidate(recordId, newStatus)`
- 拖拽中卡片半透明
- 失败时 alert 错误信息

- [ ] **Step 3: Manual test**

Run: `npm run dev`（test-demo 也需 `npm run dev` 在 3100 端口）  
Expected: 拖拽卡片到另一列后，Bitable 中 status 更新

- [ ] **Step 4: Commit**

```bash
git add src/components/KanbanBoard.tsx src/components/KanbanColumn.tsx
git commit -m "feat: add kanban board with drag-and-drop status change"
```

---

### Task 10: CandidateDrawer 详情抽屉

**Files:**
- Create: `src/components/CandidateDrawer.tsx`

- [ ] **Step 1: Implement drawer**

- 右侧滑出 panel，点击遮罩关闭
- 打开时 `fetchCandidateDetail(recordId)`
- **基本信息区**：姓名、职位、电话、邮箱、技能 tags、来源、简历链接
- **时间轴区**：7 个状态节点横排，当前 status 高亮（绿色圆点 + 加粗）
- **面试记录区**：列表显示面试官、时间、状态、面评结果

- [ ] **Step 2: Commit**

```bash
git add src/components/CandidateDrawer.tsx
git commit -m "feat: add candidate detail drawer with timeline"
```

---

### Task 11: App 组装 + 样式

**Files:**
- Modify: `src/App.tsx`
- Modify: `src/index.css`

- [ ] **Step 1: Wire all components in App.tsx**

```typescript
// src/App.tsx
import { useState } from "react"
import { useCandidates } from "./hooks/useCandidates"
import { FunnelBar } from "./components/FunnelBar"
import { FilterBar } from "./components/FilterBar"
import { KanbanBoard } from "./components/KanbanBoard"
import { CandidateDrawer } from "./components/CandidateDrawer"
import type { Candidate } from "./types/candidate"

export default function App() {
  const { candidates, funnel, filters, setFilters, loading, error, lastUpdated, refresh, moveCandidate } =
    useCandidates()
  const [selected, setSelected] = useState<Candidate | null>(null)

  return (
    <div className="app">
      <header className="app-header">
        <h1>招聘看板</h1>
      </header>
      <FunnelBar stats={funnel} loading={loading} />
      <FilterBar
        filters={filters}
        onChange={setFilters}
        onRefresh={refresh}
        lastUpdated={lastUpdated}
        loading={loading}
      />
      {error && <div className="error-banner">{error}</div>}
      <KanbanBoard
        candidates={candidates}
        loading={loading}
        onMove={moveCandidate}
        onSelect={setSelected}
      />
      {selected && (
        <CandidateDrawer
          candidate={selected}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  )
}
```

- [ ] **Step 2: Add CSS**

- 全宽布局，Kanban 列水平滚动
- 飞书 iframe 友好：无外部字体依赖，`min-height: 100vh`
- 列宽固定 `260px`，卡片间距 `8px`
- 抽屉宽 `400px`，右侧 fixed

- [ ] **Step 3: Commit**

```bash
git add src/App.tsx src/index.css
git commit -m "feat: assemble dashboard page with layout styles"
```

---

### Task 12: 构建验证 + 部署说明

**Files:**
- Modify: `README.md`（仅本仓库根目录，简短部署说明）

- [ ] **Step 1: Production build**

Run:
```bash
VITE_API_BASE_URL=https://<test-demo域名> npm run build
```
Expected: `dist/` 生成，无 TS 错误

- [ ] **Step 2: Verify dist is static-only**

Run: `npx serve dist` → 浏览器打开，确认页面加载（API 请求需 test-demo 运行）

- [ ] **Step 3: Add README deployment section**

```markdown
## 部署到 OSS

1. test-demo 服务器配置 `DASHBOARD_CORS_ORIGINS=https://<oss域名>`
2. `VITE_API_BASE_URL=https://<api域名> npm run build`
3. 上传 `dist/` 到 OSS bucket，开启静态网站托管
4. 将 OSS URL 配置到飞书网页应用（用户自行完成）
```

- [ ] **Step 4: Commit**

```bash
git add README.md
git commit -m "docs: add OSS deployment instructions"
```

---

## 端到端验证清单

- [ ] test-demo `npm test` 全部通过（含新增 dashboard 测试）
- [ ] `GET /api/dashboard/candidates` 返回真实 Bitable 数据
- [ ] 拖拽卡片改状态 → Bitable Candidate.status 更新
- [ ] 状态改为「技术面」→ Interview 表自动新建行（现有 webhook 逻辑）
- [ ] 漏斗数字与筛选联动正确
- [ ] 详情抽屉展示面试记录
- [ ] `npm run build` 产物可上传 OSS
- [ ] 飞书 iframe 内页面正常显示（用户验证）

---

## Plan Self-Review

| 规格要求 | 对应 Task |
|----------|-----------|
| GET candidates + 筛选 | Task 1-3 |
| GET detail + interviews | Task 2-3 |
| PATCH status | Task 2-3 |
| GET funnel | Task 2-3 |
| CORS | Task 3 |
| Kanban 7 列 | Task 5, 9 |
| 拖拽改状态 | Task 6, 9 |
| 详情抽屉 + 时间轴 | Task 10 |
| 漏斗 + 筛选 UI | Task 7 |
| 30s 轮询 | Task 6 |
| OSS 部署 | Task 12 |
| MVP 无鉴权 | Task 3（CORS only） |
| 不做内推/面试安排 | 未包含 |

无 TBD / 占位符。类型名前后一致（`DashboardCandidateDto` ↔ `Candidate`）。
