import ReactMarkdown from "react-markdown"

interface ChatMarkdownProps {
  content: string
  streaming?: boolean
}

export function ChatMarkdown({ content, streaming }: ChatMarkdownProps) {
  if (!content && streaming) {
    return <div className="chat-markdown chat-markdown--typing">正在查询数据并思考…</div>
  }

  return (
    <div className={`chat-markdown${streaming ? " chat-markdown--streaming" : ""}`}>
      <ReactMarkdown>{content}</ReactMarkdown>
      {streaming && <span className="chat-cursor" aria-hidden />}
    </div>
  )
}
