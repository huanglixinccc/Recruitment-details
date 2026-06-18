import { useCallback, useEffect, useState } from "react"
import { fetchChannelStats } from "../api/client"
import { FilterBar } from "./FilterBar"
import type { ChannelStatsResult, DashboardFilters } from "../types/candidate"

interface ChannelStatsPageProps {
  filters: DashboardFilters
  onFiltersChange: (filters: DashboardFilters) => void
}

function formatRate(value: number): string {
  return `${value.toFixed(1)}%`
}

function rateClass(value: number): string {
  if (value >= 30) return "rate-high"
  if (value >= 15) return "rate-mid"
  return "rate-low"
}

export function ChannelStatsPage({ filters, onFiltersChange }: ChannelStatsPageProps) {
  const [stats, setStats] = useState<ChannelStatsResult | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [lastUpdated, setLastUpdated] = useState<number | null>(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await fetchChannelStats(filters)
      setStats(data)
      setLastUpdated(Date.now())
    } catch (e) {
      setError(e instanceof Error ? e.message : "加载失败")
    } finally {
      setLoading(false)
    }
  }, [filters])

  useEffect(() => {
    refresh()
  }, [refresh])

  const maxResume = Math.max(...(stats?.items.map((i) => i.resume) ?? [0]), 1)

  return (
    <div className="channel-stats-page">
      <FilterBar
        filters={filters}
        onChange={onFiltersChange}
        onRefresh={refresh}
        lastUpdated={lastUpdated}
        loading={loading}
      />
      {error && <div className="error-banner">{error}</div>}

      {stats && (
        <>
          <div className="channel-summary-row">
            <div className="channel-summary-card">
              <span className="channel-summary-num">{stats.total.resume}</span>
              <span className="channel-summary-label">简历总量</span>
            </div>
            <div className="channel-summary-card">
              <span className="channel-summary-num">{stats.items.length}</span>
              <span className="channel-summary-label">活跃渠道数</span>
            </div>
            <div className="channel-summary-card">
              <span className={`channel-summary-num ${rateClass(stats.total.onboardRate)}`}>
                {formatRate(stats.total.onboardRate)}
              </span>
              <span className="channel-summary-label">整体入职率</span>
            </div>
            <div className="channel-summary-card">
              <span className={`channel-summary-num ${rateClass(stats.total.interviewRate)}`}>
                {formatRate(stats.total.interviewRate)}
              </span>
              <span className="channel-summary-label">整体面试转化率</span>
            </div>
          </div>

          <section className="channel-panel">
            <h2 className="channel-panel-title">简历量对比</h2>
            <div className="channel-bars">
              {stats.items.map((row) => (
                <div key={row.channel} className="channel-bar-row">
                  <span className="channel-bar-label">{row.channel}</span>
                  <div className="channel-bar-track">
                    <div
                      className="channel-bar-fill"
                      style={{ width: `${(row.resume / maxResume) * 100}%` }}
                    />
                  </div>
                  <span className="channel-bar-value">{row.resume}</span>
                </div>
              ))}
              {stats.items.length === 0 && !loading && (
                <p className="muted">当前筛选条件下暂无渠道数据</p>
              )}
            </div>
          </section>

          <section className="channel-panel">
            <h2 className="channel-panel-title">渠道转化明细</h2>
            <div className="channel-table-wrap">
              <table className="channel-table">
                <thead>
                  <tr>
                    <th>渠道</th>
                    <th>简历量</th>
                    <th>初筛通过率</th>
                    <th>面试转化率</th>
                    <th>Offer 率</th>
                    <th>入职率</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.items.map((row) => (
                    <tr key={row.channel}>
                      <td className="channel-name-cell">{row.channel}</td>
                      <td>{row.resume}</td>
                      <td>
                        <span className={`rate-pill ${rateClass(row.screenRate)}`}>
                          {formatRate(row.screenRate)}
                        </span>
                      </td>
                      <td>
                        <span className={`rate-pill ${rateClass(row.interviewRate)}`}>
                          {formatRate(row.interviewRate)}
                        </span>
                      </td>
                      <td>
                        <span className={`rate-pill ${rateClass(row.offerRate)}`}>
                          {formatRate(row.offerRate)}
                        </span>
                      </td>
                      <td>
                        <span className={`rate-pill ${rateClass(row.onboardRate)}`}>
                          {formatRate(row.onboardRate)}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {stats.items.length > 0 && (
                    <tr className="channel-table-total">
                      <td>全部渠道</td>
                      <td>{stats.total.resume}</td>
                      <td>{formatRate(stats.total.screenRate)}</td>
                      <td>{formatRate(stats.total.interviewRate)}</td>
                      <td>{formatRate(stats.total.offerRate)}</td>
                      <td>{formatRate(stats.total.onboardRate)}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <p className="channel-footnote">
              转化率 = 达到该阶段的候选人数 ÷ 该渠道简历总量。可按职位、入职时间筛选对比各渠道效果。
            </p>
          </section>
        </>
      )}
    </div>
  )
}
