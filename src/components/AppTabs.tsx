export type AppTab = "board" | "channels" | "chat"

interface AppTabsProps {
  active: AppTab
  onChange: (tab: AppTab) => void
}

const TABS: { id: AppTab; label: string }[] = [
  { id: "board", label: "招聘看板" },
  { id: "channels", label: "渠道分析" },
  { id: "chat", label: "智能问答" },
]

export function AppTabs({ active, onChange }: AppTabsProps) {
  return (
    <nav className="app-tabs" aria-label="页面切换">
      {TABS.map((tab) => (
        <button
          key={tab.id}
          type="button"
          className={`app-tab${active === tab.id ? " app-tab--active" : ""}`}
          onClick={() => onChange(tab.id)}
        >
          {tab.label}
        </button>
      ))}
    </nav>
  )
}
