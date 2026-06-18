import type { Interview } from "../types/candidate"

export function isInterviewCompleted(iv: Interview): boolean {
  return iv.interviewStatus === "已完成"
}

export function isInterviewEditable(iv: Interview): boolean {
  return !isInterviewCompleted(iv)
}

export function canCreateMeeting(iv: Interview): boolean {
  if (isInterviewCompleted(iv)) return false
  return Boolean(
    iv.interviewTime &&
      iv.interviewTime > 0 &&
      iv.interviewerName &&
      iv.interviewerOpenId,
  )
}

export function meetingDisabledReason(iv: Interview): string {
  if (isInterviewCompleted(iv)) return "面试已完成，不可创建会议"
  if (!iv.interviewTime) return "请先填写面试时间"
  if (!iv.interviewerName) return "请先填写面试官"
  if (!iv.interviewerOpenId) return "请先填写面试官 open_id"
  return ""
}

export function msToDatetimeLocal(ms?: number): string {
  if (!ms) return ""
  const d = new Date(ms)
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function datetimeLocalToMs(value: string): number | undefined {
  if (!value.trim()) return undefined
  const ms = new Date(value).getTime()
  return Number.isNaN(ms) ? undefined : ms
}
