import type { Candidate } from "../types/candidate"

const PRIORITY_ORDER: Record<string, number> = { 高: 0, 中: 1, 低: 2 }

export function sortCandidatesByMatch(candidates: Candidate[]): Candidate[] {
  return [...candidates].sort((a, b) => {
    const pa = PRIORITY_ORDER[a.priority ?? ""] ?? 3
    const pb = PRIORITY_ORDER[b.priority ?? ""] ?? 3
    if (pa !== pb) return pa - pb
    const sa = a.matchScore ?? -1
    const sb = b.matchScore ?? -1
    if (sa !== sb) return sb - sa
    return b.createdAt - a.createdAt
  })
}
