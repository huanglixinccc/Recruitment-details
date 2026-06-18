import { useState } from "react"

export type InterviewExceptionAction = "no_show" | "cancel"

interface Props {
  action: InterviewExceptionAction
  candidateName: string
  onConfirm: (note: string) => void
  onCancel: () => void
}

const COPY: Record<
  InterviewExceptionAction,
  { title: string; desc: string; confirm: string; danger?: boolean }
> = {
  no_show: {
    title: "标记候选人爽约",
    desc: "确认候选人未到场？将记录异常并关闭本次面试。",
    confirm: "确认爽约",
    danger: true,
  },
  cancel: {
    title: "取消面试",
    desc: "确认面试官临时取消？面试将重置为「待安排」，可重新协调时间。",
    confirm: "确认取消",
    danger: true,
  },
}

export function InterviewExceptionModal({ action, candidateName, onConfirm, onCancel }: Props) {
  const [note, setNote] = useState("")
  const meta = COPY[action]

  return (
    <div className="modal-overlay" onClick={onCancel}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <h3>{meta.title}</h3>
        <p className="modal-desc">
          候选人 <strong>{candidateName}</strong> — {meta.desc}
        </p>
        <textarea
          className="modal-textarea"
          placeholder="补充说明（选填）"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={3}
          autoFocus
        />
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onCancel}>
            返回
          </button>
          <button
            type="button"
            className={`btn ${meta.danger ? "btn-danger" : "btn-primary"}`}
            onClick={() => onConfirm(note)}
          >
            {meta.confirm}
          </button>
        </div>
      </div>
    </div>
  )
}
