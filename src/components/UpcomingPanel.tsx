import { useEffect, useState } from "react"
import { fetchUpcomingInterviews } from "../api/client"
import type { Candidate, UpcomingInterview, UpcomingPeriod } from "../types/candidate"

interface Props {
  onSelectCandidate: (candidate: Candidate) => void
  candidates: Candidate[]
}

function formatTime(ms: number): string {
  return new Date(ms).toLocaleString("zh-CN", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
}

export function UpcomingPanel({ onSelectCandidate, candidates }: Props) {
  const [period, setPeriod] = useState<UpcomingPeriod>("today")
  const [items, setItems] = useState<UpcomingInterview[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    fetchUpcomingInterviews(period)
      .then(setItems)
      .catch(() => setItems([]))
      .finally(() => setLoading(false))
  }, [period])

  const handleClick = (item: UpcomingInterview) => {
    const recordId = item.candidateRecordId
    if (!recordId) return
    const c = candidates.find((x) => x.recordId === recordId)
    if (c) onSelectCandidate(c)
  }

  return (
    <aside className="upcoming-panel">
      <div className="upcoming-header">
        <h3>待面试</h3>
        <div className="upcoming-tabs">
          <button
            className={`upcoming-tab ${period === "today" ? "active" : ""}`}
            onClick={() => setPeriod("today")}
          >
            今日
          </button>
          <button
            className={`upcoming-tab ${period === "week" ? "active" : ""}`}
            onClick={() => setPeriod("week")}
          >
            本周
          </button>
        </div>
      </div>

      {loading && <p className="upcoming-empty">加载中…</p>}
      {!loading && items.length === 0 && (
        <p className="upcoming-empty">暂无待面试安排</p>
      )}
      <ul className="upcoming-list">
        {items.map((item) => (
          <li
            key={item.interviewRecordId}
            className={`upcoming-item ${item.candidateRecordId ? "clickable" : ""}`}
            onClick={() => handleClick(item)}
          >
            <div className="upcoming-time">{formatTime(item.interviewTime)}</div>
            <div className="upcoming-name">{item.candidateName}</div>
            <div className="upcoming-meta">
              {item.position} · {item.interviewerName}
            </div>
            <div className="upcoming-status">{item.interviewStatus}</div>
            {item.meetingUrl && <span className="upcoming-meeting-badge">已有会议链接</span>}
          </li>
        ))}
      </ul>
    </aside>
  )
}
