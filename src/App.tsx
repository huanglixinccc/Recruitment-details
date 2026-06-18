import { useCallback, useEffect, useState } from "react"
import { useCandidates } from "./hooks/useCandidates"
import { FunnelBar } from "./components/FunnelBar"
import { FilterBar } from "./components/FilterBar"
import { KanbanBoard } from "./components/KanbanBoard"
import { CandidateDrawer } from "./components/CandidateDrawer"
import { UpcomingPanel } from "./components/UpcomingPanel"
import { RejectModal } from "./components/RejectModal"
import { Toast } from "./components/Toast"
import { AppTabs, type AppTab } from "./components/AppTabs"
import { ChatPage } from "./components/ChatPage"
import { ChannelStatsPage } from "./components/ChannelStatsPage"
import { buildCandidateSummary, copyText } from "./utils/copy"
import type { Candidate, CandidateStatus } from "./types/candidate"

export default function App() {
  const [tab, setTab] = useState<AppTab>("board")
  const {
    candidates,
    funnel,
    filters,
    setFilters,
    loading,
    error,
    lastUpdated,
    refresh,
    moveCandidate,
  } = useCandidates()
  const [selected, setSelected] = useState<Candidate | null>(null)
  const [rejectTarget, setRejectTarget] = useState<Candidate | null>(null)
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(
    null,
  )

  const showToast = useCallback((message: string, type: "success" | "error" = "success") => {
    setToast({ message, type })
  }, [])

  useEffect(() => {
    if (!toast) return
    const id = setTimeout(() => setToast(null), 3200)
    return () => clearTimeout(id)
  }, [toast])

  const handleStatusChange = useCallback(
    (recordId: string, status: CandidateStatus) => {
      const c = candidates.find((x) => x.recordId === recordId)
      if (!c || c.status === status) return
      if (status === "淘汰") {
        setRejectTarget(c)
        return
      }
      moveCandidate(recordId, status).catch(() => showToast("状态更新失败", "error"))
    },
    [candidates, moveCandidate, showToast],
  )

  const handleRejectConfirm = useCallback(
    async (reason: string) => {
      if (!rejectTarget) return
      try {
        await moveCandidate(rejectTarget.recordId, "淘汰", reason)
        showToast("已标记淘汰")
        if (selected?.recordId === rejectTarget.recordId) {
          setSelected({ ...rejectTarget, status: "淘汰", rejectReason: reason || null })
        }
      } catch {
        showToast("淘汰操作失败", "error")
      } finally {
        setRejectTarget(null)
      }
    },
    [rejectTarget, moveCandidate, showToast, selected],
  )

  const handleCopySummary = useCallback(
    async (c: Candidate) => {
      try {
        await copyText(buildCandidateSummary(c))
        showToast("候选人摘要已复制")
      } catch {
        showToast("复制失败", "error")
      }
    },
    [showToast],
  )

  const activeCount = candidates.filter(
    (c) => c.status !== "入职" && c.status !== "淘汰",
  ).length

  return (
    <div className="app">
      <header className="app-header">
        <div className="header-content">
          <div>
            <h1>招聘可视化</h1>
            <p className="header-desc">
              {tab === "board" && "可视化追踪候选人全流程，一键生成飞书面试链接"}
              {tab === "channels" && "各渠道简历量与转化率对比，辅助招聘资源决策"}
              {tab === "chat" && "基于飞书多维表格数据，自然语言查询招聘情况"}
            </p>
            <AppTabs active={tab} onChange={setTab} />
          </div>
          {tab === "board" && (
            <div className="header-stats">
              <div className="header-stat">
                <span className="header-stat-num">{activeCount}</span>
                <span className="header-stat-label">进行中</span>
              </div>
              <div className="header-stat">
                <span className="header-stat-num">{candidates.length}</span>
                <span className="header-stat-label">总候选人</span>
              </div>
            </div>
          )}
        </div>
      </header>

      <main className="app-main">
        {tab === "board" && (
          <>
            <FunnelBar stats={funnel} loading={loading} />
            <FilterBar
              filters={filters}
              onChange={setFilters}
              onRefresh={refresh}
              lastUpdated={lastUpdated}
              loading={loading}
            />
            {error && <div className="error-banner">{error}</div>}

            <div className="board-layout">
              <UpcomingPanel onSelectCandidate={setSelected} candidates={candidates} />
              <KanbanBoard
                candidates={candidates}
                loading={loading}
                onMove={moveCandidate}
                onStatusChange={handleStatusChange}
                onSelect={setSelected}
                onCopySummary={handleCopySummary}
              />
            </div>
          </>
        )}
        {tab === "channels" && (
          <ChannelStatsPage filters={filters} onFiltersChange={setFilters} />
        )}
        {tab === "chat" && <ChatPage onToast={showToast} />}
      </main>

      {selected && (
        <CandidateDrawer
          candidate={selected}
          onClose={() => setSelected(null)}
          onToast={showToast}
          onCandidateUpdate={(updated) => {
            setSelected(updated)
            refresh()
          }}
        />
      )}
      {rejectTarget && (
        <RejectModal
          candidate={rejectTarget}
          onConfirm={handleRejectConfirm}
          onCancel={() => setRejectTarget(null)}
        />
      )}
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}
    </div>
  )
}
