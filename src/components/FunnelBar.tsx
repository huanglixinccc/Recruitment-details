import type { CSSProperties } from "react"
import type { FunnelStats } from "../types/candidate"

interface Props {
  stats: FunnelStats | null
  loading: boolean
}

const STAGES: { key: keyof FunnelStats; label: string; color: string }[] = [
  { key: "resume", label: "收到简历", color: "#6366f1" },
  { key: "screen", label: "初筛通过", color: "#3b82f6" },
  { key: "interview", label: "面试中", color: "#8b5cf6" },
  { key: "offer", label: "Offer", color: "#10b981" },
  { key: "onboard", label: "入职", color: "#059669" },
]

export function FunnelBar({ stats, loading }: Props) {
  return (
    <div className="funnel-bar">
      {STAGES.map((stage, i) => (
        <div key={stage.key} className="funnel-stage">
          {i > 0 && <span className="funnel-arrow">›</span>}
          <div className="funnel-item" style={{ "--accent": stage.color } as CSSProperties}>
            <span className="funnel-count">{loading ? "—" : (stats?.[stage.key] ?? 0)}</span>
            <span className="funnel-label">{stage.label}</span>
          </div>
        </div>
      ))}
    </div>
  )
}
