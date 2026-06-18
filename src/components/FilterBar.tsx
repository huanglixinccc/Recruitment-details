import type { DashboardFilters } from "../types/candidate"

interface Props {
  filters: DashboardFilters
  onChange: (filters: DashboardFilters) => void
  onRefresh: () => void
  lastUpdated: number | null
  loading: boolean
}

function dateToMs(value: string): number | undefined {
  if (!value) return undefined
  const ms = new Date(value).getTime()
  return Number.isNaN(ms) ? undefined : ms
}

function msToDateInput(ms?: number): string {
  if (!ms) return ""
  return new Date(ms).toISOString().slice(0, 10)
}

export function FilterBar({ filters, onChange, onRefresh, lastUpdated, loading }: Props) {
  const update = (patch: Partial<DashboardFilters>) => onChange({ ...filters, ...patch })

  return (
    <div className="filter-bar">
      <input
        className="filter-input"
        placeholder="职位筛选"
        value={filters.position ?? ""}
        onChange={(e) => update({ position: e.target.value || undefined })}
      />
      <input
        className="filter-input"
        type="date"
        value={msToDateInput(filters.startTime)}
        onChange={(e) => update({ startTime: dateToMs(e.target.value) })}
      />
      <input
        className="filter-input"
        type="date"
        value={msToDateInput(filters.endTime)}
        onChange={(e) => update({ endTime: dateToMs(e.target.value) })}
      />
      <input
        className="filter-input"
        placeholder="搜索姓名"
        value={filters.search ?? ""}
        onChange={(e) => update({ search: e.target.value || undefined })}
      />
      <button className="btn" onClick={onRefresh} disabled={loading}>
        {loading ? "加载中…" : "刷新"}
      </button>
      {lastUpdated && (
        <span className="last-updated">
          更新于 {new Date(lastUpdated).toLocaleTimeString("zh-CN")}
        </span>
      )}
    </div>
  )
}
