interface Props {
  message: string
  type?: "success" | "error"
  onClose: () => void
}

export function Toast({ message, type = "success", onClose }: Props) {
  return (
    <div className={`toast toast-${type}`} onClick={onClose}>
      <span className="toast-icon">{type === "success" ? "✓" : "!"}</span>
      <span>{message}</span>
    </div>
  )
}
