import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  Clock,
  Plane,
  RefreshCcw,
  TrendingUp,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { getMlAirportDemandForecast } from '../api/datasetApi'

function getRiskStyle(risk) {
  if (risk === 'High') {
    return {
      card: 'border-red-200 bg-red-50',
      badge: 'border-red-200 bg-red-100 text-red-700',
    }
  }

  if (risk === 'Medium') {
    return {
      card: 'border-amber-200 bg-amber-50',
      badge: 'border-amber-200 bg-amber-100 text-amber-700',
    }
  }

  return {
    card: 'border-emerald-200 bg-emerald-50',
    badge: 'border-emerald-200 bg-emerald-100 text-emerald-700',
  }
}

function MetricCard({ title, value, subtitle, icon: Icon, tone = 'cyan' }) {
  const tones = {
    cyan: 'bg-cyan-50 text-cyan-700 border-cyan-200',
    emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    amber: 'bg-amber-50 text-amber-700 border-amber-200',
    red: 'bg-red-50 text-red-700 border-red-200',
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm text-slate-500">{title}</p>
          <p className="mt-2 text-3xl font-bold text-slate-900">{value}</p>
          {subtitle && <p className="mt-2 text-xs leading-5 text-slate-500">{subtitle}</p>}
        </div>

        <div className={`rounded-2xl border p-3 ${tones[tone]}`}>
          <Icon size={22} />
        </div>
      </div>
    </div>
  )
}

function ChartPanel({ title, subtitle, children }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-bold text-slate-900">{title}</h2>
      {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      <div className="mt-5 h-80">{children}</div>
    </div>
  )
}

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload || payload.length === 0) return null

  return (
    <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm shadow-xl">
      {label && <p className="mb-1 font-bold text-slate-900">{label}</p>}
      {payload.map((item, index) => (
        <p key={`${item.name}-${index}`} className="text-slate-700">
          {item.name}: <span className="font-bold text-cyan-700">{item.value}</span>
        </p>
      ))}
    </div>
  )
}

function AiForecastPage() {
  const [forecastData, setForecastData] = useState([])
  const [activeIndex, setActiveIndex] = useState(0)
  const [isRunning, setIsRunning] = useState(true)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    async function fetchForecast() {
      try {
        setLoading(true)
        setError('')

        const result = await getMlAirportDemandForecast()
        setForecastData(Array.isArray(result.data) ? result.data : [])
      } catch (err) {
        console.error(err)
        setError('Could not load AI airport demand forecast.')
      } finally {
        setLoading(false)
      }
    }

    fetchForecast()
  }, [])

  useEffect(() => {
    if (!isRunning || forecastData.length === 0) return undefined

    const timer = setInterval(() => {
      setActiveIndex((current) => {
        if (forecastData.length === 0) return 0
        return (current + 1) % forecastData.length
      })
    }, 3500)

    return () => clearInterval(timer)
  }, [forecastData, isRunning])

  const activeForecast = forecastData[activeIndex]

  const summary = useMemo(() => {
    const totalDemand = forecastData.reduce((sum, item) => sum + item.predictedDemand, 0)
    const totalShortage = forecastData.reduce((sum, item) => sum + item.predictedShortage, 0)
    const totalSafeSupply = forecastData.reduce((sum, item) => sum + item.safeReusableSupply, 0)
    const highRiskAirports = forecastData.filter((item) => item.forecastRisk === 'High').length

    return {
      totalDemand,
      totalShortage,
      totalSafeSupply,
      highRiskAirports,
    }
  }, [forecastData])

  const chartData = useMemo(() => {
    return forecastData.slice(0, 10).map((item) => ({
      airport: item.airport,
      Demand: item.predictedDemand,
      'Safe Supply': item.safeReusableSupply,
      Shortage: item.predictedShortage,
    }))
  }, [forecastData])

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-5 text-center shadow-sm">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-cyan-600 border-t-transparent" />
          <p className="mt-4 text-sm font-semibold text-slate-700">
            Loading AI forecast...
          </p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-red-700">
        <h3 className="text-lg font-bold">Forecast Error</h3>
        <p className="mt-2 text-sm">{error}</p>
      </div>
    )
  }

  if (!activeForecast) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-sm text-slate-600">No forecast data available.</p>
      </div>
    )
  }

  const activeStyle = getRiskStyle(activeForecast.forecastRisk)

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-cyan-700">
              AI Forecast
            </p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">
              Airport Demand Forecast
            </h1>
            <p className="mt-3 max-w-5xl text-sm leading-6 text-slate-600">
              Forecast estimates destination-airport ULD demand, available reusable supply, and shortage risk.
            </p>
          </div>

          <div className="rounded-full border border-cyan-200 bg-cyan-50 px-4 py-2 text-xs font-semibold text-cyan-700">
            12-hour forecast horizon
          </div>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          title="Predicted Total Demand"
          value={summary.totalDemand}
          subtitle="Estimated destination demand"
          icon={TrendingUp}
          tone="cyan"
        />

        <MetricCard
          title="Safe Reusable Supply"
          value={summary.totalSafeSupply}
          subtitle="Reusable ULDs available"
          icon={RefreshCcw}
          tone="emerald"
        />

        <MetricCard
          title="Predicted Shortage"
          value={summary.totalShortage}
          subtitle="Demand not covered by supply"
          icon={AlertTriangle}
          tone="red"
        />

        <MetricCard
          title="High-Risk Airports"
          value={summary.highRiskAirports}
          subtitle="Airports needing action"
          icon={Plane}
          tone="amber"
        />
      </section>

      <section className="grid gap-6 xl:grid-cols-[420px_1fr]">
        <div className={`rounded-2xl border p-5 shadow-sm ${activeStyle.card}`}>
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
                Current Forecast Focus
              </p>
              <h2 className="mt-2 text-4xl font-bold text-slate-900">
                {activeForecast.airport}
              </h2>
              <p className="mt-1 text-sm text-slate-700">
                {activeForecast.city} · {activeForecast.country}
              </p>
            </div>

            <span className={`rounded-full border px-3 py-1 text-xs font-bold ${activeStyle.badge}`}>
              {activeForecast.forecastRisk} Risk
            </span>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-white/70 bg-white/80 p-3">
              <p className="text-xs text-slate-500">Demand</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {activeForecast.predictedDemand}
              </p>
            </div>

            <div className="rounded-xl border border-white/70 bg-white/80 p-3">
              <p className="text-xs text-slate-500">Safe Supply</p>
              <p className="mt-1 text-2xl font-bold text-emerald-700">
                {activeForecast.safeReusableSupply}
              </p>
            </div>

            <div className="rounded-xl border border-white/70 bg-white/80 p-3">
              <p className="text-xs text-slate-500">Shortage</p>
              <p className="mt-1 text-2xl font-bold text-red-700">
                {activeForecast.predictedShortage}
              </p>
            </div>

            <div className="rounded-xl border border-white/70 bg-white/80 p-3">
              <p className="text-xs text-slate-500">Critical Blocked</p>
              <p className="mt-1 text-2xl font-bold text-amber-700">
                {activeForecast.criticalBlocked}
              </p>
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-white/70 bg-white/80 p-4">
            <div className="flex items-center gap-2 text-slate-700">
              <Clock size={16} />
              <p className="text-sm font-bold">Recommendation</p>
            </div>
            <p className="mt-2 text-sm leading-6 text-slate-700">
              {activeForecast.recommendation}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setIsRunning((current) => !current)}
            className="mt-4 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            {isRunning ? 'Pause Forecast Stream' : 'Resume Forecast Stream'}
          </button>
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="text-lg font-bold text-slate-900">
              Airport Forecast Ranking
            </h2>
          </div>

          <div className="max-h-[520px] overflow-auto">
            <table className="w-full min-w-[980px] text-left text-sm">
              <thead className="sticky top-0 bg-slate-50 text-xs uppercase tracking-[0.16em] text-slate-500">
                <tr>
                  <th className="px-4 py-3">Airport</th>
                  <th className="px-4 py-3">City / Country</th>
                  <th className="px-4 py-3">Demand</th>
                  <th className="px-4 py-3">Safe Supply</th>
                  <th className="px-4 py-3">Shortage</th>
                  <th className="px-4 py-3">Critical</th>
                  <th className="px-4 py-3">Risk</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-200 bg-white">
                {forecastData.map((item, index) => {
                  const style = getRiskStyle(item.forecastRisk)
                  const isActive = index === activeIndex

                  return (
                    <tr
                      key={item.airport}
                      onClick={() => setActiveIndex(index)}
                      className={`cursor-pointer hover:bg-slate-50 ${
                        isActive ? 'bg-cyan-50' : ''
                      }`}
                    >
                      <td className="px-4 py-3 font-bold text-slate-900">{item.airport}</td>
                      <td className="px-4 py-3 text-slate-700">
                        <p className="font-semibold">{item.city}</p>
                        <p className="text-xs text-slate-500">{item.country}</p>
                      </td>
                      <td className="px-4 py-3 text-slate-700">{item.predictedDemand}</td>
                      <td className="px-4 py-3 text-emerald-700">{item.safeReusableSupply}</td>
                      <td className="px-4 py-3 font-bold text-red-700">
                        {item.predictedShortage}
                      </td>
                      <td className="px-4 py-3 text-amber-700">{item.criticalBlocked}</td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full border px-3 py-1 text-xs font-bold ${style.badge}`}>
                          {item.forecastRisk}
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <ChartPanel
        title="Demand vs Safe Supply"
        subtitle="Compares forecast demand, reusable supply, and shortage by airport."
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="airport" stroke="#475569" />
            <YAxis stroke="#475569" />
            <Tooltip content={<CustomTooltip />} />
            <Legend />
            <Bar dataKey="Demand" fill="#0891b2" radius={[6, 6, 0, 0]} />
            <Bar dataKey="Safe Supply" fill="#059669" radius={[6, 6, 0, 0]} />
            <Bar dataKey="Shortage" fill="#dc2626" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartPanel>
    </div>
  )
}

export default AiForecastPage