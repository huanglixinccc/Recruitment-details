import type { CandidateStatus } from "../types/candidate"

export const KANBAN_COLUMNS: CandidateStatus[] = [
  "待筛选",
  "初筛通过",
  "技术面",
  "HR面",
  "Offer",
  "入职",
  "淘汰",
]

export const STATUS_COLORS: Record<CandidateStatus, string> = {
  待筛选: "#94a3b8",
  初筛通过: "#60a5fa",
  技术面: "#818cf8",
  HR面: "#a78bfa",
  Offer: "#34d399",
  入职: "#10b981",
  淘汰: "#9ca3af",
}
