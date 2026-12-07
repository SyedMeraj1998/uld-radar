import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  Battery,
  Clock,
  Database,
  Plane,
  Radio,
  RefreshCcw,
  ShieldAlert,
} from 'lucide-react'
import {
  getDatasetSummary,
  getUldRecords,
  loadDataset,
} from '../api/datasetApi'
import UldFilters from '../components/dashboard/UldFilters'
import UldDetailPanel from '../components/dashboard/UldDetailPanel'
import UldMap from '../components/map/UldMap'
import { getStatusTone } from '../utils/statusUtils'

function StatCard({ title, value, subtitle, icon: Icon, tone = 'cyan' }) {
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

function UldTable({ records, selectedUld, setSelectedUld, mapSectionRef }) {
  function handleRowClick(record) {
    setSelectedUld({
      ...record,
      selectedAt: Date.now(),
    })

    setTimeout(() => {
      mapSectionRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      })
    }, 80)
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-200 px-5 py-4">
        <h2 className="text-lg font-bold text-slate-900">ULD Destination List</h2>
      </div>

      <div className="max-h-[460px] overflow-auto">
        <table className="w-full min-w-[980px] border-collapse text-left text-sm">
          <thead className="sticky top-0 z-10 bg-slate-50 text-xs uppercase tracking-[0.18em] text-slate-500">
            <tr>
              <th className="px-5 py-4">ULD ID</th>
              <th className="px-5 py-4">Flight</th>
              <th className="px-5 py-4">Route</th>
              <th className="px-5 py-4">Destination</th>
              <th className="px-5 py-4">Stage</th>
              <th className="px-5 py-4">Risk</th>
              <th className="px-5 py-4">Battery</th>
              <th className="px-5 py-4">Dwell</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-200">
            {records.slice(0, 600).map((record, index) => {
              const statusTone = getStatusTone(record.status)
              const isSelected =
                selectedUld?.recordId === record.recordId || selectedUld?.id === record.id

              return (
                <tr
                  key={`${record.id}-${record.recordId}-${index}`}
                  onClick={() => handleRowClick(record)}
                  className={`cursor-pointer transition hover:bg-slate-50 ${
                    isSelected ? 'bg-cyan-50' : 'bg-white'
                  }`}
                >
                  <td className="px-5 py-4">
                    <p className="font-bold text-slate-900">{record.id}</p>
                    <p className="mt-1 text-xs text-slate-500">{record.recordId}</p>
                  </td>

                  <td className="px-5 py-4">
                    <p className="font-semibold text-cyan-700">{record.flightNumber}</p>
                    <p className="mt-1 text-xs text-slate-500">{record.aircraftType}</p>
                  </td>

                  <td className="px-5 py-4 text-slate-700">
                    {record.originAirport} → {record.destinationAirport}
                  </td>

                  <td className="px-5 py-4">
                    <p className="font-semibold text-slate-900">{record.destinationAirport}</p>
                    <p className="mt-1 text-xs text-slate-500">{record.nextTurnAirport}</p>
                  </td>

                  <td className="px-5 py-4">
                    <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700">
                      {record.uldLoadStatus}
                    </span>
                  </td>

                  <td className="px-5 py-4">
                    <span
                      className={`rounded-full border px-3 py-1 text-xs font-bold ${statusTone.bg} ${statusTone.text} ${statusTone.border}`}
                    >
                      {record.status}
                    </span>
                  </td>

                  <td className="px-5 py-4 text-slate-700">{record.batteryPct}%</td>
                  <td className="px-5 py-4 text-slate-700">{record.dwellTimeHrs} hrs</td>
                </tr>
              )
            })}

            {records.length === 0 && (
              <tr>
                <td colSpan="8" className="px-5 py-12 text-center text-slate-500">
                  No ULDs matched your filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function DestinationStageSummary({ records, destinationFilter }) {
  const summary = useMemo(() => {
    const stageCounts = {
      Assigned: 0,
      Loaded: 0,
      'In Transit': 0,
      Empty: 0,
      Exception: 0,
      Other: 0,
    }

    records.forEach((record) => {
      const stage = record.uldLoadStatus || 'Other'

      if (stageCounts[stage] !== undefined) {
        stageCounts[stage] += 1
      } else {
        stageCounts.Other += 1
      }
    })

    return stageCounts
  }, [records])

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div>
        <h2 className="text-lg font-bold text-slate-900">
          {destinationFilter === 'All'
            ? 'All Destination Stage Summary'
            : `${destinationFilter} Route Stage Summary`}
        </h2>
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-6">
        {Object.entries(summary).map(([stage, count]) => (
          <div key={stage} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs text-slate-500">{stage}</p>
            <p className="mt-2 text-2xl font-bold text-slate-900">{count}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

function DashboardPage() {
  const mapSectionRef = useRef(null)

  const [summary, setSummary] = useState(null)
  const [ulds, setUlds] = useState([])
  const [selectedUld, setSelectedUld] = useState(null)

  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [layerFilter, setLayerFilter] = useState('All')
  const [destinationFilter, setDestinationFilter] = useState('All')
  const [loadStatusFilter, setLoadStatusFilter] = useState('All')

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  function handleClearFilters() {
    setSearchTerm('')
    setStatusFilter('All')
    setLayerFilter('All')
    setDestinationFilter('All')
    setLoadStatusFilter('All')

    if (ulds.length > 0) {
      setSelectedUld({ ...ulds[0] })
    }
  }

  useEffect(() => {
    async function fetchDashboardData() {
      try {
        setLoading(true)
        setError('')

        await loadDataset()

        const [summaryData, uldData] = await Promise.all([
          getDatasetSummary(),
          getUldRecords({ limit: 'all' }),
        ])

        const safeUlds = Array.isArray(uldData) ? uldData : []

        setSummary(summaryData)
        setUlds(safeUlds)

        if (safeUlds.length > 0) {
          setSelectedUld({ ...safeUlds[0] })
        }
      } catch (err) {
        console.error(err)
        setError('Could not connect to backend API. Make sure backend is running on http://localhost:5000')
      } finally {
        setLoading(false)
      }
    }

    fetchDashboardData()
  }, [])

  const destinationOptions = useMemo(() => {
    const destinations = new Set()

    ulds.forEach((record) => {
      if (record.destinationAirport) {
        destinations.add(record.destinationAirport)
      }
    })

    return Array.from(destinations).sort()
  }, [ulds])

  const uldOptions = useMemo(() => {
    return ulds
      .map((record) => ({
        value: `${record.id}__${record.recordId}`,
        searchValue: record.id,
        label: `${record.id} | Flight ${record.flightNumber} | ${record.originAirport} → ${record.destinationAirport}`,
        record,
      }))
      .sort((a, b) => a.label.localeCompare(b.label))
  }, [ulds])

  const filteredUlds = useMemo(() => {
    return ulds.filter((record) => {
      const search = searchTerm.trim().toLowerCase()

      const matchesSearch =
        search === '' ||
        String(record.id || '').toLowerCase().includes(search) ||
        String(record.recordId || '').toLowerCase().includes(search) ||
        String(record.flightNumber || '').toLowerCase().includes(search) ||
        String(record.destinationAirport || '').toLowerCase().includes(search) ||
        String(record.originAirport || '').toLowerCase().includes(search) ||
        `${record.originAirport || ''}-${record.destinationAirport || ''}`.toLowerCase().includes(search)

      const matchesStatus =
        statusFilter === 'All' ||
        String(record.status || '').toLowerCase() === statusFilter.toLowerCase()

      const matchesLayer =
        layerFilter === 'All' ||
        String(record.technologyLayer || '').toLowerCase() === layerFilter.toLowerCase()

      const matchesDestination =
        destinationFilter === 'All' ||
        String(record.destinationAirport || '').toLowerCase() === destinationFilter.toLowerCase()

      const matchesLoadStatus =
        loadStatusFilter === 'All' ||
        String(record.uldLoadStatus || '').toLowerCase().includes(loadStatusFilter.toLowerCase())

      return matchesSearch && matchesStatus && matchesLayer && matchesDestination && matchesLoadStatus
    })
  }, [ulds, searchTerm, statusFilter, layerFilter, destinationFilter, loadStatusFilter])

  useEffect(() => {
    if (filteredUlds.length === 0) {
      setSelectedUld(null)
      return
    }

    const selectedStillVisible = filteredUlds.some(
      (record) =>
        record.recordId === selectedUld?.recordId ||
        record.id === selectedUld?.id
    )

    if (!selectedStillVisible) {
      setSelectedUld({ ...filteredUlds[0] })
    }
  }, [filteredUlds, selectedUld])

  const routeCount = useMemo(() => {
    const routes = new Set()

    filteredUlds.forEach((record) => {
      if (record.originAirport && record.destinationAirport) {
        routes.add(`${record.originAirport}-${record.destinationAirport}`)
      }
    })

    return routes.size
  }, [filteredUlds])

  const selectedDestinationCount = filteredUlds.length

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-5 text-center shadow-sm">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-cyan-600 border-t-transparent" />
          <p className="mt-4 text-sm text-slate-600">Loading ULD dashboard...</p>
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
    <div className="space-y-6">
      <section ref={mapSectionRef}>
        <div className="mb-3 flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Destination-Linked ULD Map
            </h1>
            <p className="text-sm text-slate-500">
              Showing {selectedDestinationCount} ULD dots across {routeCount} destination routes.
            </p>
          </div>

          <div className="rounded-full border border-cyan-200 bg-cyan-50 px-4 py-2 text-xs font-semibold text-cyan-700">
            TPE origin hub with flight-assigned destination view
          </div>
        </div>

        <div className="grid gap-6 2xl:grid-cols-[1fr_420px]">
          <UldMap
            records={filteredUlds}
            selectedUld={selectedUld}
            onSelectUld={setSelectedUld}
            destinationFilter={destinationFilter}
          />

          <UldDetailPanel selectedUld={selectedUld} />
        </div>
      </section>

      <UldFilters
        searchTerm={searchTerm}
        setSearchTerm={setSearchTerm}
        statusFilter={statusFilter}
        setStatusFilter={setStatusFilter}
        layerFilter={layerFilter}
        setLayerFilter={setLayerFilter}
        destinationFilter={destinationFilter}
        setDestinationFilter={setDestinationFilter}
        loadStatusFilter={loadStatusFilter}
        setLoadStatusFilter={setLoadStatusFilter}
        destinationOptions={destinationOptions}
        uldOptions={uldOptions}
        onClearFilters={handleClearFilters}
      />

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total ULDs"
          value={summary?.totalULDs ?? ulds.length}
          subtitle="Dataset ULD records"
          icon={Database}
          tone="cyan"
        />
        <StatCard
          title="Assigned to Flight"
          value={summary?.assignedToFlight ?? 0}
          subtitle="ULDs linked to flight movement"
          icon={Plane}
          tone="violet"
        />
        <StatCard
          title="Reusable ULDs"
          value={summary?.reusableULDs ?? 0}
          subtitle="Safe for next-turn planning"
          icon={RefreshCcw}
          tone="emerald"
        />
        <StatCard
          title="Critical Alerts"
          value={summary?.criticalAlerts ?? 0}
          subtitle="Immediate exception handling"
          icon={ShieldAlert}
          tone="red"
        />
      </section>

      <UldTable
        records={filteredUlds}
        selectedUld={selectedUld}
        setSelectedUld={setSelectedUld}
        mapSectionRef={mapSectionRef}
      />

      <DestinationStageSummary records={filteredUlds} destinationFilter={destinationFilter} />

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Normal"
          value={filteredUlds.filter((record) => record.status === 'Normal').length}
          subtitle="Filtered ULDs"
          icon={Radio}
          tone="emerald"
        />
        <StatCard
          title="Warnings"
          value={filteredUlds.filter((record) => record.status === 'Operational Warning').length}
          subtitle="Filtered ULDs"
          icon={AlertTriangle}
          tone="amber"
        />
        <StatCard
          title="Avg Battery"
          value={`${(
            filteredUlds.reduce((sum, record) => sum + Number(record.batteryPct || 0), 0) /
            Math.max(filteredUlds.length, 1)
          ).toFixed(1)}%`}
          subtitle="Filtered ULDs"
          icon={Battery}
          tone="cyan"
        />
        <StatCard
          title="Avg Dwell"
          value={`${(
            filteredUlds.reduce((sum, record) => sum + Number(record.dwellTimeHrs || 0), 0) /
            Math.max(filteredUlds.length, 1)
          ).toFixed(1)}h`}
          subtitle="Filtered ULDs"
          icon={Clock}
          tone="violet"
        />
      </section>
    </div>
  )
}

export default DashboardPage