import { useState } from "react"
import {
  createMeetingLink,
  prepareBossInterviewDraft,
  reportInterviewException,
  updateInterview,
} from "../api/client"
import {
  InterviewExceptionModal,
  type InterviewExceptionAction,
} from "./InterviewExceptionModal"
import type { Interview } from "../types/candidate"
import {
  canCreateMeeting,
  datetimeLocalToMs,
  isInterviewCompleted,
  isInterviewEditable,
  meetingDisabledReason,
  msToDatetimeLocal,
} from "../utils/interview"
import { copyText } from "../utils/copy"

function isBossSource(source?: string): boolean {
  if (!source?.trim()) return false
  const s = source.trim().toLowerCase()
  return s === "boss直聘" || s === "boss" || s.includes("boss")
}

interface Props {
  interview: Interview
  candidateName?: string
  resumeSource?: string
  platformChatUrl?: string | null
  onUpdate: (updated: Interview) => void
  onToast: (message: string, type?: "success" | "error") => void
}

function formatTime(ms?: number): string {
  if (!ms) return "—"
  return new Date(ms).toLocaleString("zh-CN")
}

export function InterviewItem({
  interview,
  candidateName = "候选人",
  resumeSource = "",
  platformChatUrl,
  onUpdate,
  onToast,
}: Props) {
  const [creating, setCreating] = useState(false)
  const [bossDrafting, setBossDrafting] = useState(false)
  const [saving, setSaving] = useState(false)
  const [exceptionLoading, setExceptionLoading] = useState(false)
  const [pendingAction, setPendingAction] = useState<InterviewExceptionAction | null>(null)
  const [editing, setEditing] = useState(!interview.interviewTime && isInterviewEditable(interview))
  const [timeInput, setTimeInput] = useState(msToDatetimeLocal(interview.interviewTime))
  const [nameInput, setNameInput] = useState(interview.interviewerName ?? "")
  const [openIdInput, setOpenIdInput] = useState(interview.interviewerOpenId ?? "")

  const completed = isInterviewCompleted(interview)
  const editable = isInterviewEditable(interview)
  const ready = canCreateMeeting(interview)
  const reason = meetingDisabledReason(interview)
  const hasUrl = Boolean(interview.meetingUrl)
  const showMeetingActions = editable
  const showBossDraft = editable && isBossSource(resumeSource)
  const bossDraftReady = Boolean(interview.interviewTime)

  const handleSave = async () => {
    const interviewTime = datetimeLocalToMs(timeInput)
    if (!interviewTime) {
      onToast("请填写面试时间", "error")
      return
    }
    setSaving(true)
    try {
      const updated = await updateInterview(interview.recordId, {
        interviewTime,
        interviewerName: nameInput.trim() || undefined,
        interviewerOpenId: openIdInput.trim() || undefined,
      })
      onUpdate(updated)
      setEditing(false)
      onToast("面试信息已保存")
    } catch (e) {
      onToast(e instanceof Error ? e.message : "保存失败", "error")
    } finally {
      setSaving(false)
    }
  }

  const handleCreateMeeting = async () => {
    if (!ready) {
      onToast(reason, "error")
      return
    }
    setCreating(true)
    try {
      const result = await createMeetingLink(interview.recordId)
      await copyText(result.clipboardText)
      onToast(result.fromCache ? "已有会议链接，已复制到剪贴板" : "会议邀请已复制到剪贴板")
      if (!result.fromCache) {
        onUpdate({ ...interview, meetingUrl: result.meeting.url })
      }
    } catch (e) {
      onToast(e instanceof Error ? e.message : "创建会议失败", "error")
    } finally {
      setCreating(false)
    }
  }

  const handleCopyMeetingUrl = async (url: string) => {
    try {
      await copyText(url)
      onToast("会议链接已复制")
    } catch {
      onToast("复制失败", "error")
    }
  }

  const handleBossDraft = async () => {
    if (!platformChatUrl?.trim()) {
      onToast("请先在候选人表填写 platformChatUrl（Boss 私信会话链接）", "error")
      return
    }
    setBossDrafting(true)
    try {
      const result = await prepareBossInterviewDraft(interview.recordId)
      onToast(result.message)
    } catch (e) {
      onToast(e instanceof Error ? e.message : "Boss 预填失败", "error")
    } finally {
      setBossDrafting(false)
    }
  }

  const hasException =
    interview.exceptionType && interview.exceptionStatus === "待处理"
  const canReportException = editable && !hasException

  const handleExceptionConfirm = async (note: string) => {
    if (!pendingAction) return
    setExceptionLoading(true)
    try {
      const updated = await reportInterviewException(interview.recordId, pendingAction, note)
      onUpdate(updated)
      onToast(pendingAction === "no_show" ? "已标记爽约" : "已取消面试")
      setPendingAction(null)
    } catch (e) {
      onToast(e instanceof Error ? e.message : "操作失败", "error")
    } finally {
      setExceptionLoading(false)
    }
  }

  const handleResolve = async () => {
    setExceptionLoading(true)
    try {
      const updated = await reportInterviewException(interview.recordId, "resolve")
      onUpdate(updated)
      onToast("异常已标记为已处理")
    } catch (e) {
      onToast(e instanceof Error ? e.message : "操作失败", "error")
    } finally {
      setExceptionLoading(false)
    }
  }

  return (
    <div
      className={`interview-item ${completed ? "interview-completed" : ""} ${hasException ? "interview-exception" : ""}`}
    >
      <div className="interview-header">
        <span>{interview.interviewerName ?? "面试官未填"}</span>
        <span className="interview-status">{interview.interviewStatus ?? "—"}</span>
      </div>

      {hasException && (
        <div className="interview-exception-banner">
          <div>
            <strong>{interview.exceptionType}</strong>
            <span> · 待 HR 处理</span>
            {interview.exceptionNote && (
              <p className="interview-exception-note">{interview.exceptionNote}</p>
            )}
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={exceptionLoading}
            onClick={handleResolve}
          >
            标记已处理
          </button>
        </div>
      )}

      {canReportException && (
        <div className="interview-exception-actions">
          <button
            type="button"
            className="btn btn-ghost btn-sm btn-danger-outline"
            disabled={exceptionLoading}
            onClick={() => setPendingAction("no_show")}
          >
            候选人爽约
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={exceptionLoading}
            onClick={() => setPendingAction("cancel")}
          >
            取消面试
          </button>
        </div>
      )}

      {editable && editing ? (
        <div className="interview-edit-form">
          <label className="interview-field">
            <span>面试时间</span>
            <input
              type="datetime-local"
              className="filter-input interview-input"
              value={timeInput}
              onChange={(e) => setTimeInput(e.target.value)}
            />
          </label>
          <label className="interview-field">
            <span>面试官</span>
            <input
              className="filter-input interview-input"
              placeholder="面试官姓名"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
            />
          </label>
          <label className="interview-field">
            <span>open_id</span>
            <input
              className="filter-input interview-input"
              placeholder="ou_xxxxxxxx"
              value={openIdInput}
              onChange={(e) => setOpenIdInput(e.target.value)}
            />
          </label>
          <div className="interview-edit-actions">
            <button className="btn btn-sm" disabled={saving} onClick={handleSave}>
              {saving ? "保存中…" : "保存"}
            </button>
            {interview.interviewTime && (
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setEditing(false)
                  setTimeInput(msToDatetimeLocal(interview.interviewTime))
                  setNameInput(interview.interviewerName ?? "")
                  setOpenIdInput(interview.interviewerOpenId ?? "")
                }}
              >
                取消
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          <div className="interview-time">{formatTime(interview.interviewTime)}</div>
          {editable && (
            <button className="interview-edit-link" onClick={() => setEditing(true)}>
              编辑面试信息
            </button>
          )}
        </>
      )}

      {interview.reviewResult && (
        <div className="interview-review">
          面评：{interview.reviewResult}
          {interview.reviewContent && ` — ${interview.reviewContent}`}
        </div>
      )}

      {hasUrl && (
        <div className="meeting-url-row">
          <a href={interview.meetingUrl!} target="_blank" rel="noreferrer">
            会议链接
          </a>
          <button
            className="card-copy-btn"
            onClick={() => handleCopyMeetingUrl(interview.meetingUrl!)}
          >
            复制链接
          </button>
        </div>
      )}

      {showBossDraft && (
        <div className="boss-draft-row">
          <button
            type="button"
            className="btn btn-ghost btn-sm btn-boss-draft"
            disabled={bossDrafting || !bossDraftReady || !platformChatUrl?.trim()}
            onClick={handleBossDraft}
            title={
              !bossDraftReady
                ? "请先填写并保存面试时间"
                : platformChatUrl?.trim()
                  ? "打开 Boss 对话框并预填话术，需人工点击发送"
                  : "缺少 platformChatUrl"
            }
          >
            {bossDrafting ? "打开 Boss 中…" : "Boss 预填话术"}
          </button>
          {!bossDraftReady && (
            <p className="meeting-hint">请先填写面试时间</p>
          )}
          {bossDraftReady && !platformChatUrl?.trim() && (
            <p className="meeting-hint">需在 Bitable 填写 platformChatUrl</p>
          )}
        </div>
      )}

      {showMeetingActions && (
        <>
          <button
            className={`btn-meeting ${ready || hasUrl ? "" : "btn-meeting-disabled"}`}
            disabled={(!ready && !hasUrl) || creating}
            title={
              hasUrl
                ? "复制已有会议邀请"
                : ready
                  ? "创建飞书视频会议并复制邀请"
                  : reason
            }
            onClick={handleCreateMeeting}
          >
            {creating
              ? "处理中…"
              : hasUrl
                ? "📋 复制会议邀请"
                : "📹 创建飞书会议链接"}
          </button>
          {!ready && !hasUrl && <p className="meeting-hint">{reason}</p>}
        </>
      )}

      {completed && !hasException && (
        <p className="interview-completed-hint">面试已完成，不可编辑或新建会议</p>
      )}

      {pendingAction && (
        <InterviewExceptionModal
          action={pendingAction}
          candidateName={candidateName}
          onConfirm={handleExceptionConfirm}
          onCancel={() => setPendingAction(null)}
        />
      )}
    </div>
  )
}
