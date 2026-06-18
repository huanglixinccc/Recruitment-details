import { useState } from "react"
import type { Candidate } from "../types/candidate"

interface Props {
  candidate: Candidate
  onConfirm: (reason: string) => void
  onCancel: () => void
}

export function RejectModal({ candidate, onConfirm, onCancel }: Props) {
  const [reason, setReason] = useState("")

  return (
    <div className="modal-overlay" onClick={onCancel}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <h3>淘汰候选人</h3>
        <p className="modal-desc">
          确认将 <strong>{candidate.name ?? "未命名"}</strong> 标记为淘汰？请填写原因便于后续复盘。
        </p>
        <textarea
          className="modal-textarea"
          placeholder="淘汰原因（选填，建议填写）"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={4}
          autoFocus
        />
        <div className="modal-actions">
          <button className="btn btn-ghost" onClick={onCancel}>
            取消
          </button>
          <button className="btn btn-danger" onClick={() => onConfirm(reason)}>
            确认淘汰
          </button>
        </div>
      </div>
    </div>
  )
}
