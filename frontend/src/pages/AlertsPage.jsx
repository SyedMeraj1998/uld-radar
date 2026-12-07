import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  Battery,
  Clock,
  MapPin,
  Plane,
  Radio,
  RefreshCcw,
  Route,
  Satellite,
  Search,
  ShieldAlert,
  Thermometer,
} from 'lucide-react'
import { getAlerts, loadDataset } from '../api/datasetApi'
import LiveAlertFeed from '../components/alerts/LiveAlertFeed'
import { getStatusTone } from '../utils/statusUtils'

function getLayerBadge(layer) {
  const value = String(layer || '').toLowerCase()

  if (value.includes('nb')) {
    return 'border-emerald-200 bg-emerald-50 text-emerald-700'
  }

  if (value.includes('ble')) {
    return 'border-violet-200 bg-violet-50 text-violet-700'
  }

  if (value.includes('iridium')) {
    return 'border-amber-200 bg-amber-50 text-amber-700'
  }

  if (value.includes('rfid')) {
    return 'border-cyan-200 bg-cyan-50 text-cyan-700'
  }

  return 'border-slate-200 bg-slate-50 text-slate-700'
}

function AlertStatCard({ title, value, subtitle, icon: Icon, tone = 'cyan' }) {
  const toneClasses = {
    cyan: 'text-cyan-700 bg-cyan-50 ring-cyan-200',
    emerald: 'text-emerald-700 bg-emerald-50 ring-emerald-200',
    amber: 'text-amber-700 bg-amber-50 ring-amber-200',
    red: 'text-red-700 bg-red-50 ring-red-200',
    violet: 'text-violet-700 bg-violet-50 ring-violet-200',
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm text-slate-500">{title}</p>
          <p className="mt-2 text-3xl font-bold text-slate-900">{value}</p>
          {subtitle && <p className="mt-2 text-xs leading-5 text-slate-500">{subtitle}</p>}
        </div>

        <div className={`rounded-2xl p-3 ring-1 ${toneClasses[tone]}`}>
          <Icon size={22} />
        </div>
      </div>
    </div>
  )
}

function DetailMetric({ icon: Icon, label, value }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-slate-200 py-3 last:border-b-0">
      <div className="flex items-center gap-2 text-slate-500">
        <Icon size={16} />
        <span className="text-sm">{label}</span>
      </div>

      <span className="text-right text-sm font-semibold text-slate-900">
        {value === undefined || value === null || value === '' ? 'N/A' : value}
      </span>
    </div>
  )
}

function ReasonBox({ title, reasons, tone }) {
  if (!Array.isArray(reasons) || reasons.length === 0) {
    return null
  }

  return (
    <div className={`rounded-xl border p-4 ${tone}`}>
      <p className="text-sm font-bold">{title}</p>
      <ul className="mt-2 space-y-1 text-xs leading-5">
        {reasons.map((reason, index) => (
          <li key={`${reason}-${index}`}>• {reason}</li>
        ))}
      </ul>
    </div>
  )
}

function AlertDetailPanel({ selectedAlert }) {
  if (!selectedAlert) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-bold text-slate-900">Selected Alert</h2>
        <p className="mt-3 text-sm leading-6 text-slate-500">
          Select an alert record to inspect details.
        </p>
      </div>
    )
  }

  const statusTone = getStatusTone(selectedAlert.status)
  const layerTone = getLayerBadge(selectedAlert.technologyLayer)

  return (
    <div className="max-h-[820px] overflow-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-slate-500">Selected Alert</p>
          <h2 className="mt-1 text-2xl font-bold text-slate-900">{selectedAlert.id}</h2>
          <p className="mt-1 text-sm text-slate-500">{selectedAlert.recordId}</p>
        </div>

        <span
          className={`rounded-full border px-3 py-1 text-xs font-bold ${statusTone.bg} ${statusTone.text} ${statusTone.border}`}
        >
          {selectedAlert.status}
        </span>
      </div>

      <div className="mt-5 grid gap-3">
        <div className="rounded-xl border border-cyan-200 bg-cyan-50 px-4 py-3">
          <div className="flex items-center gap-2 text-cyan-700">
            <Plane size={17} />
            <p className="text-sm font-bold">Flight {selectedAlert.flightNumber || 'N/A'}</p>
          </div>
          <p className="mt-2 text-xs text-cyan-800">
            {selectedAlert.originAirport} → {selectedAlert.destinationAirport}
          </p>
        </div>

        <div className={`rounded-xl border px-4 py-3 text-sm font-semibold ${layerTone}`}>
          Technology Layer: {selectedAlert.technologyLayer}
        </div>
      </div>

      <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
        <DetailMetric icon={Plane} label="Flight Number" value={selectedAlert.flightNumber} />
        <DetailMetric icon={Plane} label="Flight Status" value={selectedAlert.flightStatus} />
        <DetailMetric icon={RefreshCcw} label="ULD Stage" value={selectedAlert.uldLoadStatus} />
        <DetailMetric icon={RefreshCcw} label="Lifecycle Status" value={selectedAlert.uldLifecycleStatus} />
        <DetailMetric
          icon={MapPin}
          label="Current Airport"
          value={`${selectedAlert.currentAirport || 'N/A'} - ${selectedAlert.currentCity || 'Unknown'}`}
        />
        <DetailMetric icon={MapPin} label="Destination Airport" value={selectedAlert.destinationAirport} />
        <DetailMetric
          icon={Route}
          label="Route"
          value={`${selectedAlert.originAirport || 'N/A'} → ${selectedAlert.destinationAirport || 'N/A'}`}
        />
        <DetailMetric icon={Clock} label="Scheduled Departure" value={selectedAlert.scheduledDeparture} />
        <DetailMetric icon={Clock} label="Scheduled Arrival" value={selectedAlert.scheduledArrival} />
        <DetailMetric icon={Clock} label="Timestamp" value={selectedAlert.timestamp} />
      </div>

      <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
        <DetailMetric icon={Battery} label="Battery" value={`${selectedAlert.batteryPct}%`} />
        <DetailMetric icon={Clock} label="Dwell Time" value={`${selectedAlert.dwellTimeHrs} hrs`} />
        <DetailMetric
          icon={Satellite}
          label="Signal Gap"
          value={`${selectedAlert.timeSinceLastSignalHrs} hrs`}
        />
        <DetailMetric icon={Route} label="Route Deviation" value={selectedAlert.routeDeviationScore} />
        <DetailMetric icon={Radio} label="NB-IoT Fail Count" value={selectedAlert.nbFailCount} />
        <DetailMetric icon={AlertTriangle} label="Shock Events" value={selectedAlert.shockEvents} />
        <DetailMetric icon={Thermometer} label="Temperature" value={`${selectedAlert.temperatureC} °C`} />
      </div>

      <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
        <div className="flex items-center gap-2 text-emerald-700">
          <RefreshCcw size={17} />
          <p className="text-sm font-bold">Reuse Recommendation</p>
        </div>
        <p className="mt-2 text-sm leading-6 text-emerald-800">
          {selectedAlert.reuseRecommendation || 'No reuse recommendation available.'}
        </p>
      </div>

      <div className="mt-5 space-y-3">
        <ReasonBox
          title="Critical Reasons"
          reasons={selectedAlert.criticalReasons}
          tone="border-red-200 bg-red-50 text-red-700"
        />

        <ReasonBox
          title="Early Warning Reasons"
          reasons={selectedAlert.earlyWarningReasons}
          tone="border-amber-200 bg-amber-50 text-amber-700"
        />
      </div>
    </div>
  )
}

function AlertsPage() {
  const [alerts, setAlerts] = useState([])
  const [selectedAlert, setSelectedAlert] = useState(null)

  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [layerFilter, setLayerFilter] = useState('All')
  const [destinationFilter, setDestinationFilter] = useState('All')

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    async function fetchAlerts() {
      try {
        setLoading(true)
        setError('')

        await loadDataset()

        const alertData = await getAlerts({ limit: 'all' })
        const safeAlerts = Array.isArray(alertData) ? alertData : []

        setAlerts(safeAlerts)

        if (safeAlerts.length > 0) {
          setSelectedAlert(safeAlerts[0])
        }
      } catch (err) {
        console.error(err)
        setError('Could not load alerts. Make sure backend is running on http://localhost:5000')
      } finally {
        setLoading(false)
      }
    }

    fetchAlerts()
  }, [])

  const destinationOptions = useMemo(() => {
    const destinations = new Set()

    alerts.forEach((alert) => {
      if (alert.destinationAirport) {
        destinations.add(alert.destinationAirport)
      }
    })

    return Array.from(destinations).sort()
  }, [alerts])

  const filteredAlerts = useMemo(() => {
    return alerts.filter((alert) => {
      const search = searchTerm.trim().toLowerCase()

      const matchesSearch =
        search === '' ||
        String(alert.id || '').toLowerCase().includes(search) ||
        String(alert.recordId || '').toLowerCase().includes(search) ||
        String(alert.flightNumber || '').toLowerCase().includes(search) ||
        String(alert.destinationAirport || '').toLowerCase().includes(search) ||
        String(alert.currentAirport || '').toLowerCase().includes(search)

      const matchesStatus =
        statusFilter === 'All' ||
        String(alert.status || '').toLowerCase() === statusFilter.toLowerCase()

      const matchesLayer =
        layerFilter === 'All' ||
        String(alert.technologyLayer || '').toLowerCase() === layerFilter.toLowerCase()

      const matchesDestination =
        destinationFilter === 'All' ||
        String(alert.destinationAirport || '').toLowerCase() === destinationFilter.toLowerCase()

      return matchesSearch && matchesStatus && matchesLayer && matchesDestination
    })
  }, [alerts, searchTerm, statusFilter, layerFilter, destinationFilter])

  useEffect(() => {
    if (filteredAlerts.length === 0) {
      setSelectedAlert(null)
      return
    }

    const selectedStillVisible = filteredAlerts.some(
      (alert) => alert.recordId === selectedAlert?.recordId || alert.id === selectedAlert?.id
    )

    if (!selectedStillVisible) {
      setSelectedAlert(filteredAlerts[0])
    }
  }, [filteredAlerts, selectedAlert])

  const fullCounts = useMemo(() => {
    return {
      totalAlerts: alerts.length,
      criticalAlerts: alerts.filter((alert) => alert.status === 'Critical').length,
      operationalWarnings: alerts.filter((alert) => alert.status === 'Operational Warning').length,
      satelliteTriggered: alerts.filter((alert) => Number(alert.satelliteTriggered) === 1).length,
    }
  }, [alerts])

  const displayedAlerts = filteredAlerts.slice(0, 500)

  function clearFilters() {
    setSearchTerm('')
    setStatusFilter('All')
    setLayerFilter('All')
    setDestinationFilter('All')

    if (alerts.length > 0) {
      setSelectedAlert(alerts[0])
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-5 text-center shadow-sm">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-red-500 border-t-transparent" />
          <p className="mt-4 text-sm text-slate-600">Loading alerts...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-red-700">
        <h3 className="text-lg font-bold">Backend connection error</h3>
        <p className="mt-2 text-sm">{error}</p>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <section>
        <h1 className="text-2xl font-bold text-slate-900">Alerts Control Center</h1>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          Review critical alerts, operational warnings, satellite-triggered cases, and selected ULD exception details.
        </p>
      </section>

      <section>
        <LiveAlertFeed />
      </section>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <AlertStatCard
          title="Total Alerts"
          value={fullCounts.totalAlerts}
          subtitle="Critical + warning records"
          icon={AlertTriangle}
          tone="amber"
        />

        <AlertStatCard
          title="Critical Alerts"
          value={fullCounts.criticalAlerts}
          subtitle="Immediate exception handling"
          icon={ShieldAlert}
          tone="red"
        />

        <AlertStatCard
          title="Operational Warnings"
          value={fullCounts.operationalWarnings}
          subtitle="Early warning layer"
          icon={AlertTriangle}
          tone="amber"
        />

        <AlertStatCard
          title="Satellite Triggered"
          value={fullCounts.satelliteTriggered}
          subtitle="Iridium fallback subset"
          icon={Satellite}
          tone="violet"
        />
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="grid gap-4 xl:grid-cols-5">
          <div>
            <label className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
              Search ULD / Flight
            </label>

            <div className="mt-2 flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2">
              <Search size={16} className="text-slate-400" />
              <input
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="ULD ID, Flight No, Airport"
                className="w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
              Alert Status
            </label>
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none"
            >
              <option value="All">All Alerts</option>
              <option value="Critical">Critical</option>
              <option value="Operational Warning">Operational Warning</option>
            </select>
          </div>

          <div>
            <label className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
              Technology Layer
            </label>
            <select
              value={layerFilter}
              onChange={(event) => setLayerFilter(event.target.value)}
              className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none"
            >
              <option value="All">All Layers</option>
              <option value="RFID">RFID</option>
              <option value="BLE">BLE</option>
              <option value="NB-IoT">NB-IoT</option>
              <option value="Iridium">Iridium</option>
            </select>
          </div>

          <div>
            <label className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
              Destination Airport
            </label>
            <select
              value={destinationFilter}
              onChange={(event) => setDestinationFilter(event.target.value)}
              className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none"
            >
              <option value="All">All Destinations</option>
              {destinationOptions.map((airport) => (
                <option key={airport} value={airport}>
                  {airport}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end">
            <button
              type="button"
              onClick={clearFilters}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-600 transition hover:border-cyan-300 hover:bg-cyan-50 hover:text-cyan-700"
            >
              Clear Filters
            </button>
          </div>
        </div>
      </section>

      <section className="grid gap-6 2xl:grid-cols-[1fr_460px]">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="text-lg font-bold text-slate-900">Alert Records</h2>
          </div>

          <div className="max-h-[820px] overflow-auto">
            <table className="w-full min-w-[1180px] border-collapse text-left text-sm">
              <thead className="sticky top-0 z-10 bg-slate-50 text-xs uppercase tracking-[0.18em] text-slate-500">
                <tr>
                  <th className="px-5 py-4">ULD ID</th>
                  <th className="px-5 py-4">Flight</th>
                  <th className="px-5 py-4">Route</th>
                  <th className="px-5 py-4">Current Airport</th>
                  <th className="px-5 py-4">Destination</th>
                  <th className="px-5 py-4">Stage</th>
                  <th className="px-5 py-4">Status</th>
                  <th className="px-5 py-4">Layer</th>
                  <th className="px-5 py-4">Battery</th>
                  <th className="px-5 py-4">Dwell</th>
                  <th className="px-5 py-4">Signal Gap</th>
                  <th className="px-5 py-4">Reasons</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-200">
                {displayedAlerts.map((alert, index) => {
                  const statusTone = getStatusTone(alert.status)
                  const layerTone = getLayerBadge(alert.technologyLayer)
                  const isSelected =
                    selectedAlert?.recordId === alert.recordId || selectedAlert?.id === alert.id

                  const reasonCount =
                    (Array.isArray(alert.criticalReasons) ? alert.criticalReasons.length : 0) +
                    (Array.isArray(alert.earlyWarningReasons)
                      ? alert.earlyWarningReasons.length
                      : 0)

                  return (
                    <tr
                      key={`${alert.id}-${alert.recordId}-${index}`}
                      onClick={() => setSelectedAlert(alert)}
                      className={`cursor-pointer transition hover:bg-slate-50 ${
                        isSelected ? 'bg-cyan-50' : 'bg-white'
                      }`}
                    >
                      <td className="px-5 py-4">
                        <p className="font-bold text-slate-900">{alert.id}</p>
                        <p className="mt-1 text-xs text-slate-500">{alert.recordId}</p>
                      </td>

                      <td className="px-5 py-4">
                        <p className="font-semibold text-cyan-700">{alert.flightNumber || 'N/A'}</p>
                        <p className="mt-1 text-xs text-slate-500">{alert.aircraftType || 'N/A'}</p>
                      </td>

                      <td className="px-5 py-4 text-slate-700">
                        {alert.originAirport || 'N/A'} → {alert.destinationAirport || 'N/A'}
                      </td>

                      <td className="px-5 py-4 text-slate-700">{alert.currentAirport || 'N/A'}</td>
                      <td className="px-5 py-4 text-slate-700">{alert.destinationAirport || 'N/A'}</td>

                      <td className="px-5 py-4">
                        <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700">
                          {alert.uldLoadStatus || 'N/A'}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`rounded-full border px-3 py-1 text-xs font-bold ${statusTone.bg} ${statusTone.text} ${statusTone.border}`}
                        >
                          {alert.status}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <span className={`rounded-full border px-3 py-1 text-xs font-bold ${layerTone}`}>
                          {alert.technologyLayer}
                        </span>
                      </td>

                      <td className="px-5 py-4 text-slate-700">{alert.batteryPct}%</td>
                      <td className="px-5 py-4 text-slate-700">{alert.dwellTimeHrs}h</td>
                      <td className="px-5 py-4 text-slate-700">
                        {alert.timeSinceLastSignalHrs}h
                      </td>
                      <td className="px-5 py-4 text-slate-700">{reasonCount}</td>
                    </tr>
                  )
                })}

                {displayedAlerts.length === 0 && (
                  <tr>
                    <td colSpan="12" className="px-5 py-12 text-center text-slate-500">
                      No alerts matched your filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <AlertDetailPanel selectedAlert={selectedAlert} />
      </section>
    </div>
  )
}

export default AlertsPage