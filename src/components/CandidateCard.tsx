import type { DraggableAttributes, DraggableSyntheticListeners } from "@dnd-kit/core"
import type { Candidate, CandidateStatus } from "../types/candidate"
import { KANBAN_COLUMNS } from "../constants/status"

interface Props {
  candidate: Candidate
  onClick: () => void
  onStatusChange: (recordId: string, status: CandidateStatus) => void
  onCopySummary: (candidate: Candidate) => void
  dragHandleListeners?: DraggableSyntheticListeners
  dragHandleAttributes?: DraggableAttributes
}

const PRIORITY_CLASS: Record<string, string> = {
  高: "priority-high",
  中: "priority-mid",
  低: "priority-low",
}

export function CandidateCard({
  candidate,
  onClick,
  onStatusChange,
  onCopySummary,
  dragHandleListeners,
  dragHandleAttributes,
}: Props) {
  return (
    <div className="candidate-card" onClick={onClick}>
      <div className="card-header">
        {dragHandleListeners && (
          <button
            type="button"
            className="card-drag-handle"
            aria-label="拖拽移动"
            onClick={(e) => e.stopPropagation()}
            {...dragHandleAttributes}
            {...dragHandleListeners}
          >
            ⠿
          </button>
        )}
        <span className="card-name">{candidate.name ?? "未命名"}</span>
        {candidate.priority && (
          <span className={`priority-tag ${PRIORITY_CLASS[candidate.priority] ?? ""}`}>
            {candidate.priority}
          </span>
        )}
      </div>
      <div className="card-position">{candidate.position ?? "职位未填"}</div>
      <div className="card-meta">
        {candidate.matchScore != null && (
          <span className="card-score">契合度 {candidate.matchScore}</span>
        )}
        <span className="card-source">{candidate.resumeSource}</span>
      </div>

      <div
        className="card-actions"
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <select
          className="card-status-select"
          value={candidate.status}
          onChange={(e) =>
            onStatusChange(candidate.recordId, e.target.value as CandidateStatus)
          }
        >
          {KANBAN_COLUMNS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <button
          className="card-copy-btn"
          title="复制候选人摘要"
          onClick={() => onCopySummary(candidate)}
        >
          复制
        </button>
      </div>
    </div>
  )
}
