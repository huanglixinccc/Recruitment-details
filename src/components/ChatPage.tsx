import { useCallback, useEffect, useRef, useState } from "react"
import { askDashboardChatStream } from "../api/client"
import { ChatMarkdown } from "./ChatMarkdown"

export interface ChatMessage {
  id: string
  role: "user" | "assistant"
  content: string
  streaming?: boolean
}

const SUGGESTIONS = [
  "当前招聘漏斗情况怎么样？",
  "给张三创建会议链接，面试官李四",
  "本周有哪些待面试的安排？",
  "有哪些候选人爽约或面试异常待处理？",
  "内推了哪些候选人？",
  "最近被淘汰的候选人及原因？",
]

interface ChatPageProps {
  onToast: (message: string, type?: "success" | "error") => void
}

export function ChatPage({ onToast }: ChatPageProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "你好，我是招聘数据助手。可以查询招聘数据，也可以用自然语言**创建飞书会议链接**（请说明候选人、面试官、会议标题等）。直接提问，或点击下方示例。",
    },
  ])
  const [input, setInput] = useState("")
  const [loading, setLoading] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" })
  }, [messages])

  const send = useCallback(
    async (text: string) => {
      const question = text.trim()
      if (!question || loading) return

      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        role: "user",
        content: question,
      }
      const assistantId = `a-${Date.now()}`
      const assistantMsg: ChatMessage = {
        id: assistantId,
        role: "assistant",
        content: "",
        streaming: true,
      }

      setMessages((prev) => [...prev, userMsg, assistantMsg])
      setInput("")
      setLoading(true)

      try {
        const history = messages
          .filter((m) => m.id !== "welcome")
          .map((m) => ({ role: m.role, content: m.content }))

        await askDashboardChatStream(question, history, (delta) => {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId ? { ...m, content: m.content + delta } : m,
            ),
          )
        })

        setMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? { ...m, streaming: false } : m)),
        )
      } catch (err) {
        const msg = err instanceof Error ? err.message : "问答失败，请稍后重试"
        onToast(msg, "error")
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? { ...m, content: m.content || `抱歉，${msg}`, streaming: false }
              : m,
          ),
        )
      } finally {
        setLoading(false)
        inputRef.current?.focus()
      }
    },
    [loading, messages, onToast],
  )

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      send(input)
    }
  }

  return (
    <div className="chat-page">
      <div className="chat-messages" ref={listRef}>
        {messages.map((m) => (
          <div key={m.id} className={`chat-bubble chat-bubble--${m.role}`}>
            <span className="chat-bubble-role">{m.role === "user" ? "你" : "助手"}</span>
            <div className="chat-bubble-content">
              {m.role === "assistant" ? (
                <ChatMarkdown content={m.content} streaming={m.streaming} />
              ) : (
                m.content
              )}
            </div>
          </div>
        ))}
      </div>

      {messages.length <= 1 && !loading && (
        <div className="chat-suggestions">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              type="button"
              className="chat-suggestion-chip"
              onClick={() => send(s)}
              disabled={loading}
            >
              {s}
            </button>
          ))}
        </div>
      )}

      <div className="chat-input-bar">
        <textarea
          ref={inputRef}
          className="chat-input"
          rows={2}
          placeholder="输入问题，例如：前端岗位本月漏斗情况"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={loading}
        />
        <button
          type="button"
          className="btn-primary chat-send-btn"
          onClick={() => send(input)}
          disabled={loading || !input.trim()}
        >
          发送
        </button>
      </div>
    </div>
  )
}
