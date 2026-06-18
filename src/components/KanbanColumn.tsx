import { useDroppable, useDraggable } from "@dnd-kit/core"
import { CSS } from "@dnd-kit/utilities"
import type { Candidate, CandidateStatus } from "../types/candidate"
import { STATUS_COLORS } from "../constants/status"
import { CandidateCard } from "./CandidateCard"

interface Props {
  status: CandidateStatus
  candidates: Candidate[]
  onSelect: (candidate: Candidate) => void
  onStatusChange: (recordId: string, status: CandidateStatus) => void
  onCopySummary: (candidate: Candidate) => void
}

export function KanbanColumn({
  status,
  candidates,
  onSelect,
  onStatusChange,
  onCopySummary,
}: Props) {
  const { setNodeRef, isOver } = useDroppable({ id: status })
  const isRejected = status === "淘汰"

  return (
    <div
      ref={setNodeRef}
      className={`kanban-column ${isRejected ? "dimmed" : ""} ${isOver ? "drag-over" : ""}`}
      style={{ borderTopColor: STATUS_COLORS[status] }}
    >
      <div className="column-header">
        <span className="column-title">{status}</span>
        <span className="column-count">{candidates.length}</span>
      </div>
      <div className="column-cards">
        {candidates.map((c) => (
          <DraggableCard
            key={c.recordId}
            candidate={c}
            onSelect={onSelect}
            onStatusChange={onStatusChange}
            onCopySummary={onCopySummary}
          />
        ))}
      </div>
    </div>
  )
}

function DraggableCard({
  candidate,
  onSelect,
  onStatusChange,
  onCopySummary,
}: {
  candidate: Candidate
  onSelect: (c: Candidate) => void
  onStatusChange: (recordId: string, status: CandidateStatus) => void
  onCopySummary: (candidate: Candidate) => void
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: candidate.recordId,
    data: { candidate },
  })

  const style = {
    transform: CSS.Translate.toString(transform),
    opacity: isDragging ? 0.5 : 1,
  }

  return (
    <div ref={setNodeRef} style={style}>
      <CandidateCard
        candidate={candidate}
        onClick={() => onSelect(candidate)}
        onStatusChange={onStatusChange}
        onCopySummary={onCopySummary}
        dragHandleListeners={listeners}
        dragHandleAttributes={attributes}
      />
    </div>
  )
}
