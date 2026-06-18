import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
  type UniqueIdentifier,
} from "@dnd-kit/core"
import { useState } from "react"
import type { Candidate, CandidateStatus } from "../types/candidate"
import { KANBAN_COLUMNS } from "../constants/status"
import { sortCandidatesByMatch } from "../utils/sortCandidates"
import { KanbanColumn } from "./KanbanColumn"
import { CandidateCard } from "./CandidateCard"

interface Props {
  candidates: Candidate[]
  loading: boolean
  onMove: (recordId: string, newStatus: string) => Promise<void>
  onStatusChange: (recordId: string, status: CandidateStatus) => void
  onSelect: (candidate: Candidate) => void
  onCopySummary: (candidate: Candidate) => void
}

export function KanbanBoard({
  candidates,
  loading,
  onMove,
  onStatusChange,
  onSelect,
  onCopySummary,
}: Props) {
  const [active, setActive] = useState<Candidate | null>(null)
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }))

  const grouped = KANBAN_COLUMNS.reduce(
    (acc, status) => {
      acc[status] = sortCandidatesByMatch(candidates.filter((c) => c.status === status))
      return acc
    },
    {} as Record<CandidateStatus, Candidate[]>,
  )

  const handleDragStart = (event: DragStartEvent) => {
    const candidate = event.active.data.current?.candidate as Candidate | undefined
    setActive(candidate ?? null)
  }

  const handleDragEnd = async (event: DragEndEvent) => {
    setActive(null)
    const { active, over } = event
    if (!over) return

    const recordId = String(active.id)
    const newStatus = resolveDropStatus(over.id, candidates)
    if (!newStatus) return

    const candidate = candidates.find((c) => c.recordId === recordId)
    if (!candidate || candidate.status === newStatus) return

    if (newStatus === "淘汰") {
      onStatusChange(recordId, newStatus)
      return
    }

    try {
      await onMove(recordId, newStatus)
    } catch {
      alert("状态更新失败，请重试")
    }
  }

  if (loading && candidates.length === 0) {
    return <div className="kanban-loading">加载候选人数据…</div>
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div className="kanban-board">
        {KANBAN_COLUMNS.map((status) => (
          <KanbanColumn
            key={status}
            status={status}
            candidates={grouped[status]}
            onSelect={onSelect}
            onStatusChange={onStatusChange}
            onCopySummary={onCopySummary}
          />
        ))}
      </div>
      <DragOverlay>
        {active ? (
          <CandidateCard
            candidate={active}
            onClick={() => {}}
            onStatusChange={() => {}}
            onCopySummary={() => {}}
          />
        ) : null}
      </DragOverlay>
    </DndContext>
  )
}

function resolveDropStatus(
  overId: UniqueIdentifier,
  candidates: Candidate[],
): CandidateStatus | null {
  const id = String(overId)
  if ((KANBAN_COLUMNS as string[]).includes(id)) {
    return id as CandidateStatus
  }
  const targetCard = candidates.find((c) => c.recordId === id)
  return targetCard?.status ?? null
}
