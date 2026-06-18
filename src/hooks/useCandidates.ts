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
    async (recordId: string, newStatus: string, rejectReason?: string) => {
      const prev = candidates
      setCandidates((cs) =>
        cs.map((c) =>
          c.recordId === recordId
            ? {
                ...c,
                status: newStatus as Candidate["status"],
                rejectReason:
                  newStatus === "淘汰" ? (rejectReason ?? c.rejectReason) : null,
              }
            : c,
        ),
      )
      try {
        await api.updateStatus(recordId, newStatus, rejectReason)
      } catch (e) {
        setCandidates(prev)
        throw e
      }
    },
    [candidates],
  )

  return {
    candidates,
    funnel,
    filters,
    setFilters,
    loading,
    error,
    lastUpdated,
    refresh,
    moveCandidate,
  }
}
