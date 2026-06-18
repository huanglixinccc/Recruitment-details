import { useEffect, useState } from "react"
import { fetchCandidateDetail, scoreCandidateMatch } from "../api/client"
import { KANBAN_COLUMNS, STATUS_COLORS } from "../constants/status"
import type { Candidate, Interview, Referral } from "../types/candidate"
import { InterviewItem } from "./InterviewItem"

interface Props {
  candidate: Candidate
  onClose: () => void
  onToast: (message: string, type?: "success" | "error") => void
  onCandidateUpdate?: (candidate: Candidate) => void
}

function formatTime(ms?: number): string {
  if (!ms) return "—"
  return new Date(ms).toLocaleString("zh-CN")
}

function isBossSource(source?: string): boolean {
  if (!source?.trim()) return false
  const s = source.trim().toLowerCase()
  return s === "boss直聘" || s === "boss" || s.includes("boss")
}

export function CandidateDrawer({ candidate, onClose, onToast, onCandidateUpdate }: Props) {
  const [detail, setDetail] = useState(candidate)
  const [interviews, setInterviews] = useState<Interview[]>([])
  const [referral, setReferral] = useState<Referral | null>(null)
  const [loading, setLoading] = useState(true)
  const [scoring, setScoring] = useState(false)

  useEffect(() => {
    setDetail(candidate)
  }, [candidate])

  useEffect(() => {
    setLoading(true)
    fetchCandidateDetail(candidate.recordId)
      .then((d) => {
        setDetail(d.candidate)
        setInterviews(d.interviews)
        setReferral(d.referral)
      })
      .catch(() => {
        setInterviews([])
        setReferral(null)
      })
      .finally(() => setLoading(false))
  }, [candidate.recordId])

  const currentIdx = KANBAN_COLUMNS.indexOf(detail.status)

  const handleRescore = async () => {
    setScoring(true)
    try {
      const result = await scoreCandidateMatch(detail.recordId, true)
      setDetail(result.candidate)
      onCandidateUpdate?.(result.candidate)
      const label = result.match
        ? `已更新：契合度 ${result.match.score}，优先级 ${result.match.priority}`
        : "评分已是最新"
      onToast(label)
    } catch (err) {
      onToast(err instanceof Error ? err.message : "JD 匹配失败", "error")
    } finally {
      setScoring(false)
    }
  }

  const handleInterviewUpdate = (recordId: string, updated: Interview) => {
    setInterviews((prev) => prev.map((iv) => (iv.recordId === recordId ? updated : iv)))
  }

  return (
    <div className="drawer-overlay" onClick={onClose}>
      <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
        <button className="drawer-close" onClick={onClose} aria-label="关闭">
          ×
        </button>

        <div className="drawer-hero">
          <div className="drawer-avatar">{(detail.name ?? "?")[0]}</div>
          <div>
            <h2>{detail.name ?? "未命名"}</h2>
            <p className="drawer-subtitle">{detail.position ?? "职位未填"}</p>
            <span
              className="drawer-status-badge"
              style={{ background: STATUS_COLORS[detail.status] }}
            >
              {detail.status}
            </span>
          </div>
        </div>

        {detail.status === "淘汰" && detail.rejectReason && (
          <div className="reject-reason-box">
            <strong>淘汰原因：</strong>
            {detail.rejectReason}
          </div>
        )}

        <section className="drawer-section">
          <div className="drawer-section-head">
            <h3>基本信息</h3>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={handleRescore}
              disabled={scoring}
            >
              {scoring ? "评分中…" : "重新匹配 JD"}
            </button>
          </div>
          <dl className="info-list">
            <dt>电话</dt>
            <dd>{detail.phone ?? "—"}</dd>
            <dt>邮箱</dt>
            <dd>{detail.email ?? "—"}</dd>
            <dt>来源</dt>
            <dd>{detail.resumeSource}</dd>
            {isBossSource(detail.resumeSource) && (
              <>
                <dt>Boss 会话链接</dt>
                <dd>
                  {detail.platformChatUrl ? (
                    <a href={detail.platformChatUrl} target="_blank" rel="noreferrer">
                      打开私信页
                    </a>
                  ) : (
                    <span className="muted">请在 Bitable 填写 platformChatUrl</span>
                  )}
                </dd>
              </>
            )}
            <dt>技能契合度</dt>
            <dd>{detail.matchScore != null ? `${detail.matchScore} 分` : "待评分"}</dd>
            <dt>优先级</dt>
            <dd>{detail.priority ?? "—"}</dd>
            {detail.resumeUrl && (
              <>
                <dt>简历</dt>
                <dd>
                  <a href={detail.resumeUrl} target="_blank" rel="noreferrer">
                    查看简历
                  </a>
                </dd>
              </>
            )}
          </dl>
          {detail.skills.length > 0 && (
            <div className="skill-tags">
              {detail.skills.map((s) => (
                <span key={s} className="skill-tag">
                  {s}
                </span>
              ))}
            </div>
          )}
        </section>

        {referral && (
          <section className="drawer-section referral-section">
            <h3>内推信息</h3>
            <dl className="info-list">
              <dt>内推人</dt>
              <dd>{referral.referrerName}</dd>
              <dt>内推时间</dt>
              <dd>{formatTime(referral.referralTime)}</dd>
              <dt>内推状态</dt>
              <dd>{referral.currentStatus || "—"}</dd>
            </dl>
          </section>
        )}

        <section className="drawer-section">
          <h3>招聘流程</h3>
          <div className="timeline">
            {KANBAN_COLUMNS.filter((s) => s !== "淘汰").map((status, i) => {
              const active = status === detail.status
              const passed = i < currentIdx && detail.status !== "淘汰"
              return (
                <div
                  key={status}
                  className={`timeline-node ${active ? "active" : ""} ${passed ? "passed" : ""}`}
                >
                  <div
                    className="timeline-dot"
                    style={{ background: active || passed ? STATUS_COLORS[status] : "#e2e8f0" }}
                  />
                  <span className="timeline-label">{status}</span>
                </div>
              )
            })}
            {detail.status === "淘汰" && (
              <div className="timeline-node active rejected">
                <div className="timeline-dot" style={{ background: STATUS_COLORS["淘汰"] }} />
                <span className="timeline-label">淘汰</span>
              </div>
            )}
          </div>
        </section>

        <section className="drawer-section">
          <h3>面试记录</h3>
          {isBossSource(detail.resumeSource) && (
            <p className="boss-draft-tip muted">
              Boss 候选人可在下方面试卡片使用「Boss 预填话术」（需已填面试时间与 platformChatUrl）
            </p>
          )}
          {loading && <p className="muted">加载中…</p>}
          {!loading && interviews.length === 0 && (
            <p className="muted">暂无面试记录（候选人进入技术面/HR面后会自动创建）</p>
          )}
          {interviews.map((iv) => (
            <InterviewItem
              key={iv.recordId}
              interview={iv}
              candidateName={detail.name ?? "未命名"}
              resumeSource={detail.resumeSource}
              platformChatUrl={detail.platformChatUrl}
              onUpdate={(updated) => handleInterviewUpdate(iv.recordId, updated)}
              onToast={onToast}
            />
          ))}
        </section>
      </div>
    </div>
  )
}
