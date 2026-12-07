import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  Battery,
  CheckCircle2,
  Clock,
  Database,
  MapPin,
  Radio,
  Satellite,
  ShieldAlert,
  Thermometer,
  Wifi,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { getAlerts, getDatasetSummary, getUldRecords, loadDataset } from '../api/datasetApi'

const chartColors = {
  normal: '#10b981',
  warning: '#f59e0b',
  critical: '#ef4444',
  cyan: '#22d3ee',
  violet: '#8b5cf6',
  emerald: '#10b981',
  amber: '#f59e0b',
  red: '#ef4444',
}

function AnalyticsCard({ title, value, subtitle, icon: Icon, tone = 'cyan' }) {
  const toneClasses = {
    cyan: 'text-cyan-300 bg-cyan-500/10 ring-cyan-400/20',
    emerald: 'text-emerald-300 bg-emerald-500/10 ring-emerald-400/20',
    amber: 'text-amber-300 bg-amber-500/10 ring-amber-400/20',
    red: 'text-red-300 bg-red-500/10 ring-red-400/20',
    violet: 'text-violet-300 bg-violet-500/10 ring-violet-400/20',
  }

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 shadow-xl shadow-black/20">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm text-slate-400">{title}</p>
          <p className="mt-2 text-3xl font-bold text-slate-50">{value}</p>
          {subtitle && <p className="mt-2 text-xs leading-5 text-slate-500">{subtitle}</p>}
        </div>

        <div className={`rounded-2xl p-3 ring-1 ${toneClasses[tone]}`}>
          <Icon size={22} />
        </div>
      </div>
    </div>
  )
}

function ChartPanel({ title, subtitle, children }) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 shadow-xl shadow-black/20">
      <div>
        <h2 className="text-lg font-bold text-slate-50">{title}</h2>
        {subtitle && <p className="mt-1 text-sm text-slate-400">{subtitle}</p>}
      </div>

      <div className="mt-5 h-80">{children}</div>
    </div>
  )
}

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload || payload.length === 0) {
    return null
  }

  return (
    <div className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm shadow-xl">
      {label && <p className="mb-1 font-semibold text-slate-100">{label}</p>}
      {payload.map((item, index) => (
        <p key={`${item.name}-${index}`} className="text-slate-300">
          {item.name}: <span className="font-bold text-cyan-300">{item.value}</span>
        </p>
      ))}
    </div>
  )
}

function getAverage(records, fieldName) {
  if (!Array.isArray(records) || records.length === 0) {
    return 0
  }

  const validValues = records
    .map((record) => Number(record[fieldName]))
    .filter((value) => Number.isFinite(value))

  if (validValues.length === 0) {
    return 0
  }

  const total = validValues.reduce((sum, value) => sum + value, 0)
  return total / validValues.length
}

function AnalyticsPage() {
  const [summary, setSummary] = useState(null)
  const [ulds, setUlds] = useState([])
  const [alerts, setAlerts] = useState([])

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    async function fetchAnalyticsData() {
      try {
        setLoading(true)
        setError('')

        await loadDataset()

        const [summaryData, uldData, alertData] = await Promise.all([
          getDatasetSummary(),
          getUldRecords({ limit: 'all' }),
          getAlerts({ limit: 'all' }),
        ])

        setSummary(summaryData)
        setUlds(Array.isArray(uldData) ? uldData : [])
        setAlerts(Array.isArray(alertData) ? alertData : [])
      } catch (err) {
        console.error(err)
        setError('Could not load analytics data. Make sure backend is running on http://localhost:5000')
      } finally {
        setLoading(false)
      }
    }

    fetchAnalyticsData()
  }, [])

  const statusData = useMemo(() => {
    return [
      { name: 'Normal', value: summary?.normal || 0, color: chartColors.normal },
      { name: 'Operational Warnings', value: summary?.operationalWarnings || 0, color: chartColors.warning },
      { name: 'Critical Alerts', value: summary?.criticalAlerts || 0, color: chartColors.critical },
    ]
  }, [summary])

  const layerData = useMemo(() => {
    return [
      { name: 'RFID', value: summary?.rfidLayer || 0, color: chartColors.cyan },
      { name: 'BLE', value: summary?.bleLayer || 0, color: chartColors.violet },
      { name: 'NB-IoT', value: summary?.nbIotLayer || 0, color: chartColors.emerald },
      { name: 'Iridium', value: summary?.iridiumLayer || 0, color: chartColors.amber },
    ]
  }, [summary])

  const riskSignalData = useMemo(() => {
    return [
      { name: 'Early Warning', value: summary?.earlyWarningSignals || 0 },
      { name: 'Critical Signals', value: summary?.criticalSignals || 0 },
      { name: 'Missing / No Signal', value: summary?.missingOrNoSignal || 0 },
      { name: 'Satellite Triggered', value: summary?.satelliteTriggered || 0 },
    ]
  }, [summary])

  const alertLayerData = useMemo(() => {
    const counts = {
      RFID: 0,
      BLE: 0,
      'NB-IoT': 0,
      Iridium: 0,
      Other: 0,
    }

    alerts.forEach((alert) => {
      const layer = String(alert.technologyLayer || '')

      if (layer.includes('RFID')) counts.RFID += 1
      else if (layer.includes('BLE')) counts.BLE += 1
      else if (layer.includes('NB')) counts['NB-IoT'] += 1
      else if (layer.includes('Iridium')) counts.Iridium += 1
      else counts.Other += 1
    })

    return Object.entries(counts)
      .filter(([, value]) => value > 0)
      .map(([name, value]) => ({ name, value }))
  }, [alerts])

  const operationalAverages = useMemo(() => {
    return [
      { name: 'Avg Battery %', value: Number(getAverage(ulds, 'batteryPct').toFixed(2)) },
      { name: 'Avg Dwell Hrs', value: Number(getAverage(ulds, 'dwellTimeHrs').toFixed(2)) },
      { name: 'Avg Signal Gap Hrs', value: Number(getAverage(ulds, 'timeSinceLastSignalHrs').toFixed(2)) },
      { name: 'Avg Route Deviation', value: Number(getAverage(ulds, 'routeDeviationScore').toFixed(3)) },
    ]
  }, [ulds])

  const oneRecordSyncedCount = useMemo(() => {
    return ulds.filter((record) => Number(record.oneRecordSynced) === 1).length
  }, [ulds])

  const totalRecordCount = ulds.length
  const oneRecordSyncRate =
    totalRecordCount > 0 ? ((oneRecordSyncedCount / totalRecordCount) * 100).toFixed(1) : '0.0'

  const criticalRate =
    summary?.totalULDs > 0
      ? (((summary?.criticalAlerts || 0) / summary.totalULDs) * 100).toFixed(1)
      : '0.0'

  const warningRate =
    summary?.totalULDs > 0
      ? (((summary?.operationalWarnings || 0) / summary.totalULDs) * 100).toFixed(1)
      : '0.0'

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="rounded-2xl border border-slate-800 bg-slate-900 px-6 py-5 text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-cyan-400 border-t-transparent" />
          <p className="mt-4 text-sm text-slate-300">Loading analytics from backend...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-red-800/60 bg-red-950/40 p-6 text-red-200">
        <h3 className="text-lg font-bold">Backend connection error</h3>
        <p className="mt-2 text-sm">{error}</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <section>
        <div>
          <h1 className="text-2xl font-bold text-slate-50">Analytics Overview</h1>
          <p className="mt-2 text-sm text-slate-400">
            Operational intelligence for ULD status, tracking layers, risk signals, and data sync.
          </p>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <AnalyticsCard
          title="Total ULDs"
          value={summary?.totalULDs || 0}
          subtitle="Complete dataset loaded by backend"
          icon={Database}
          tone="cyan"
        />

        <AnalyticsCard
          title="Critical Rate"
          value={`${criticalRate}%`}
          subtitle={`${summary?.criticalAlerts || 0} critical ULDs`}
          icon={ShieldAlert}
          tone="red"
        />

        <AnalyticsCard
          title="Warning Rate"
          value={`${warningRate}%`}
          subtitle={`${summary?.operationalWarnings || 0} operational warnings`}
          icon={AlertTriangle}
          tone="amber"
        />

        <AnalyticsCard
          title="ONE Record Sync"
          value={`${oneRecordSyncRate}%`}
          subtitle={`${oneRecordSyncedCount} of ${totalRecordCount} records`}
          icon={CheckCircle2}
          tone="emerald"
        />
      </section>

      <section className="grid gap-6 xl:grid-cols-2">
        <ChartPanel
          title="ULD Status Distribution"
          subtitle="Normal, warning, and critical classification from backend summary."
        >
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={statusData}
                dataKey="value"
                nameKey="name"
                innerRadius={72}
                outerRadius={110}
                paddingAngle={4}
                label
              >
                {statusData.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
            </PieChart>
          </ResponsiveContainer>
        </ChartPanel>

        <ChartPanel
          title="Technology Layer Distribution"
          subtitle="Visibility layer distribution across RFID, BLE, NB-IoT, and Iridium."
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={layerData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="name" stroke="#94a3b8" />
              <YAxis stroke="#94a3b8" />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="value" name="ULDs" radius={[10, 10, 0, 0]}>
                {layerData.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartPanel>
      </section>

      <section className="grid gap-6 xl:grid-cols-2">
        <ChartPanel
          title="Risk Signal Analytics"
          subtitle="Operational risk signals detected by the warning and critical logic."
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={riskSignalData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="name" stroke="#94a3b8" />
              <YAxis stroke="#94a3b8" />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="value" name="Signals" fill="#22d3ee" radius={[10, 10, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartPanel>

        <ChartPanel
          title="Alert Load by Technology Layer"
          subtitle="Shows which tracking layer is associated with alert records."
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={alertLayerData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="name" stroke="#94a3b8" />
              <YAxis stroke="#94a3b8" />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="value" name="Alerts" fill="#f59e0b" radius={[10, 10, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartPanel>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        <AnalyticsCard
          title="Airport-Mapped Locations"
          value={summary?.airportBasedLocations || 0}
          subtitle="Coordinates generated from airport-code mapping"
          icon={MapPin}
          tone="cyan"
        />

        <AnalyticsCard
          title="Satellite Triggered"
          value={summary?.satelliteTriggered || 0}
          subtitle="Iridium fallback trigger events"
          icon={Satellite}
          tone="amber"
        />

        <AnalyticsCard
          title="Missing / No Signal"
          value={summary?.missingOrNoSignal || 0}
          subtitle="ULDs with missing or no recent signal"
          icon={Wifi}
          tone="red"
        />
      </section>

      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 shadow-xl shadow-black/20">
        <div>
          <h2 className="text-lg font-bold text-slate-50">Operational Averages</h2>
          <p className="mt-1 text-sm text-slate-400">
            Calculated from the full backend ULD dataset.
          </p>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl border border-slate-700 bg-slate-950/70 p-4">
            <div className="flex items-center gap-3 text-cyan-300">
              <Battery size={18} />
              <p className="text-sm font-semibold">Average Battery</p>
            </div>
            <p className="mt-3 text-2xl font-bold text-slate-50">
              {operationalAverages[0]?.value || 0}%
            </p>
          </div>

          <div className="rounded-xl border border-slate-700 bg-slate-950/70 p-4">
            <div className="flex items-center gap-3 text-amber-300">
              <Clock size={18} />
              <p className="text-sm font-semibold">Average Dwell Time</p>
            </div>
            <p className="mt-3 text-2xl font-bold text-slate-50">
              {operationalAverages[1]?.value || 0} hrs
            </p>
          </div>

          <div className="rounded-xl border border-slate-700 bg-slate-950/70 p-4">
            <div className="flex items-center gap-3 text-violet-300">
              <Radio size={18} />
              <p className="text-sm font-semibold">Average Signal Gap</p>
            </div>
            <p className="mt-3 text-2xl font-bold text-slate-50">
              {operationalAverages[2]?.value || 0} hrs
            </p>
          </div>

          <div className="rounded-xl border border-slate-700 bg-slate-950/70 p-4">
            <div className="flex items-center gap-3 text-red-300">
              <Thermometer size={18} />
              <p className="text-sm font-semibold">Avg Route Deviation</p>
            </div>
            <p className="mt-3 text-2xl font-bold text-slate-50">
              {operationalAverages[3]?.value || 0}
            </p>
          </div>
        </div>
      </section>
    </div>
  )
}

export default AnalyticsPage