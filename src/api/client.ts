import type {
  Candidate,
  DashboardFilters,
  FunnelStats,
  ChannelStatsResult,
  Interview,
  MeetingLinkResult,
  Referral,
  UpcomingInterview,
  UpcomingPeriod,
} from "../types/candidate"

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

export async function fetchChannelStats(
  filters: DashboardFilters,
): Promise<ChannelStatsResult> {
  const res = await fetch(`${BASE}/api/dashboard/channels/stats${qs(filters)}`)
  if (!res.ok) throw new Error(`fetchChannelStats failed: ${res.status}`)
  return res.json()
}

export async function fetchCandidateDetail(recordId: string): Promise<{
  candidate: Candidate
  interviews: Interview[]
  referral: Referral | null
}> {
  const res = await fetch(`${BASE}/api/dashboard/candidates/${recordId}`)
  if (!res.ok) throw new Error(`fetchCandidateDetail failed: ${res.status}`)
  return res.json()
}

export async function fetchUpcomingInterviews(
  period: UpcomingPeriod,
): Promise<UpcomingInterview[]> {
  const res = await fetch(`${BASE}/api/dashboard/interviews/upcoming?period=${period}`)
  if (!res.ok) throw new Error(`fetchUpcomingInterviews failed: ${res.status}`)
  const data = await res.json()
  return data.items
}

export async function scoreCandidateMatch(
  recordId: string,
  force = false,
): Promise<{ candidate: Candidate; match: { score: number; priority: string } | null }> {
  const res = await fetch(`${BASE}/api/dashboard/candidates/${recordId}/match`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ force }),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error ?? `scoreCandidateMatch failed: ${res.status}`)
  return data
}

export async function updateStatus(
  recordId: string,
  status: string,
  rejectReason?: string,
): Promise<void> {
  const res = await fetch(`${BASE}/api/dashboard/candidates/${recordId}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status, ...(rejectReason ? { rejectReason } : {}) }),
  })
  if (!res.ok) {
    const data = await res.json().catch(() => ({}))
    throw new Error(data.error ?? `updateStatus failed: ${res.status}`)
  }
}

export interface UpdateInterviewPayload {
  interviewTime?: number
  interviewerName?: string
  interviewerOpenId?: string
}

export type InterviewExceptionAction = "no_show" | "cancel" | "resolve"

export async function reportInterviewException(
  interviewRecordId: string,
  action: InterviewExceptionAction,
  note?: string,
): Promise<Interview> {
  const res = await fetch(`${BASE}/api/dashboard/interviews/${interviewRecordId}/exception`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, ...(note?.trim() ? { note: note.trim() } : {}) }),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error ?? `reportInterviewException failed: ${res.status}`)
  return data.interview
}

export interface BossDraftResult {
  status: "filled"
  draftText: string
  chatUrl: string
  message: string
  inputSelector: string
}

export async function prepareBossInterviewDraft(
  interviewRecordId: string,
  chatUrl?: string,
): Promise<BossDraftResult> {
  const res = await fetch(`${BASE}/api/dashboard/interviews/${interviewRecordId}/boss-draft`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(chatUrl ? { chatUrl } : {}),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error ?? `prepareBossInterviewDraft failed: ${res.status}`)
  return data
}

export async function updateInterview(
  interviewRecordId: string,
  payload: UpdateInterviewPayload,
): Promise<Interview> {
  const res = await fetch(`${BASE}/api/dashboard/interviews/${interviewRecordId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error ?? `updateInterview failed: ${res.status}`)
  return data.interview
}

export interface ChatHistoryItem {
  role: "user" | "assistant"
  content: string
}

export async function askDashboardChatStream(
  message: string,
  history: ChatHistoryItem[],
  onDelta: (chunk: string) => void,
): Promise<void> {
  const res = await fetch(`${BASE}/api/dashboard/chat/stream`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message, history }),
  })

  if (!res.ok) {
    const data = await res.json().catch(() => ({}))
    throw new Error(data.error ?? `askDashboardChatStream failed: ${res.status}`)
  }

  if (!res.body) throw new Error("流式响应为空")

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ""

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })

    let boundary = buffer.indexOf("\n\n")
    while (boundary !== -1) {
      const block = buffer.slice(0, boundary)
      buffer = buffer.slice(boundary + 2)
      parseSseBlock(block, onDelta)
      boundary = buffer.indexOf("\n\n")
    }
  }

  if (buffer.trim()) parseSseBlock(buffer, onDelta)
}

function parseSseBlock(block: string, onDelta: (chunk: string) => void) {
  for (const line of block.split("\n")) {
    const trimmed = line.trim()
    if (!trimmed.startsWith("data:")) continue
    const payload = trimmed.slice(5).trim()
    if (!payload) continue
    let event: { type?: string; content?: string; error?: string }
    try {
      event = JSON.parse(payload)
    } catch {
      continue
    }
    if (event.type === "delta" && typeof event.content === "string") {
      onDelta(event.content)
    }
    if (event.type === "error") {
      throw new Error(event.error ?? "问答失败")
    }
  }
}

export async function createMeetingLink(interviewRecordId: string): Promise<MeetingLinkResult> {
  const res = await fetch(`${BASE}/api/dashboard/interviews/${interviewRecordId}/meeting`, {
    method: "POST",
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error ?? `createMeetingLink failed: ${res.status}`)
  return data
}
