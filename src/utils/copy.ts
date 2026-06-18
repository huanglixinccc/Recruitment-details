import type { Candidate } from "../types/candidate"

export async function copyText(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text)
    return
  }
  const ta = document.createElement("textarea")
  ta.value = text
  ta.style.position = "fixed"
  ta.style.left = "-9999px"
  document.body.appendChild(ta)
  ta.select()
  document.execCommand("copy")
  document.body.removeChild(ta)
}

export function buildCandidateSummary(c: Candidate): string {
  return [
    "【候选人摘要】",
    `姓名：${c.name ?? "未命名"}`,
    `职位：${c.position ?? "未填"}`,
    `电话：${c.phone ?? "未填"}`,
    `当前阶段：${c.status}`,
    `来源：${c.resumeSource}`,
  ].join("\n")
}
