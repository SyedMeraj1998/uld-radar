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
  Thermometer,
} from 'lucide-react'
import { formatValue, getLayerTone, getStatusTone } from '../../utils/statusUtils'

function MetricRow({ icon: Icon, label, value }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-slate-800 py-3 last:border-b-0">
      <div className="flex items-center gap-2 text-slate-400">
        <Icon size={16} />
        <span className="text-sm">{label}</span>
      </div>
      <span className="text-right text-sm font-semibold text-slate-100">{formatValue(value)}</span>
    </div>
  )
}

function ReasonList({ title, reasons, tone }) {
  if (!Array.isArray(reasons) || reasons.length === 0) {
    return null
  }

  return (
    <div className={`rounded-xl border p-4 ${tone}`}>
      <p className="text-sm font-bold">{title}</p>
      <ul className="mt-2 space-y-1 text-xs">
        {reasons.map((reason, index) => (
          <li key={`${reason}-${index}`}>• {reason}</li>
        ))}
      </ul>
    </div>
  )
}

function UldDetailPanel({ selectedUld }) {
  if (!selectedUld) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
        <h2 className="text-lg font-bold">ULD Detail Panel</h2>
        <p className="mt-3 text-sm leading-6 text-slate-400">
          Click a route, destination, or ULD marker to inspect flight number, risk status,
          next-turn plan, and reuse recommendation.
        </p>

        <div className="mt-5 rounded-xl border border-cyan-400/20 bg-cyan-500/10 p-4 text-sm text-cyan-200">
          Flight-linked ULD monitoring is based on dataset flight numbers and operational fields.
        </div>
      </div>
    )
  }

  const statusTone = getStatusTone(selectedUld.status)
  const layerTone = getLayerTone(selectedUld.technologyLayer)

  return (
    <div className="max-h-[680px] overflow-auto rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-xl shadow-black/20">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-slate-500">Selected ULD</p>
          <h2 className="mt-1 text-2xl font-bold text-slate-50">{selectedUld.id}</h2>
          <p className="mt-1 text-sm text-slate-400">{selectedUld.recordId}</p>
        </div>

        <span
          className={`rounded-full border px-3 py-1 text-xs font-bold ${statusTone.bg} ${statusTone.text} ${statusTone.border}`}
        >
          {selectedUld.status}
        </span>
      </div>

      <div className="mt-5 grid gap-3">
        <div className="rounded-xl border border-cyan-400/20 bg-cyan-500/10 px-4 py-3">
          <div className="flex items-center gap-2 text-cyan-200">
            <Plane size={17} />
            <p className="text-sm font-bold">Flight {selectedUld.flightNumber || 'N/A'}</p>
          </div>
          <p className="mt-2 text-xs text-cyan-100/80">
            {selectedUld.originAirport} → {selectedUld.destinationAirport}
          </p>
        </div>

        <div className={`rounded-xl border px-4 py-3 text-sm font-semibold ${layerTone}`}>
          Technology Layer: {selectedUld.technologyLayer}
        </div>

        <div className="rounded-xl border border-slate-700 bg-slate-950/70 px-4 py-3 text-xs leading-5 text-slate-400">
          Flight assignment source: {selectedUld.flightAssignmentSource || 'dataset_field'}
        </div>
      </div>

      <div className="mt-5 rounded-xl border border-slate-800 bg-slate-950/70 p-4">
        <MetricRow icon={Plane} label="Flight Number" value={selectedUld.flightNumber} />
        <MetricRow icon={Plane} label="Airline" value={selectedUld.airlineCode} />
        <MetricRow icon={Plane} label="Aircraft Type" value={selectedUld.aircraftType} />
        <MetricRow icon={Clock} label="Scheduled Departure" value={selectedUld.scheduledDeparture} />
        <MetricRow icon={Clock} label="Scheduled Arrival" value={selectedUld.scheduledArrival} />
        <MetricRow icon={Plane} label="Flight Status" value={selectedUld.flightStatus} />
        <MetricRow icon={RefreshCcw} label="ULD Load Status" value={selectedUld.uldLoadStatus} />
        <MetricRow icon={RefreshCcw} label="Lifecycle Status" value={selectedUld.uldLifecycleStatus} />
        <MetricRow icon={Route} label="Next Turn Airport" value={selectedUld.nextTurnAirport} />
        <MetricRow icon={Clock} label="Next Turn Time" value={selectedUld.nextTurnTime} />
      </div>

      <div className="mt-5 rounded-xl border border-emerald-400/20 bg-emerald-500/10 p-4">
        <div className="flex items-center gap-2 text-emerald-200">
          <RefreshCcw size={17} />
          <p className="text-sm font-bold">Reuse Recommendation</p>
        </div>
        <p className="mt-2 text-sm leading-6 text-emerald-100/80">
          {selectedUld.reuseRecommendation || 'No reuse recommendation available.'}
        </p>
      </div>

      <div className="mt-5 rounded-xl border border-slate-800 bg-slate-950/70 p-4">
        <MetricRow
          icon={MapPin}
          label="Current Airport"
          value={`${selectedUld.currentAirport} - ${selectedUld.currentCity}`}
        />
        <MetricRow
          icon={Route}
          label="Route"
          value={`${selectedUld.originAirport} → ${selectedUld.destinationAirport}`}
        />
        <MetricRow icon={Clock} label="Timestamp" value={selectedUld.timestamp} />
        <MetricRow icon={Radio} label="Zone" value={selectedUld.zone} />
        <MetricRow icon={Battery} label="Battery" value={`${selectedUld.batteryPct}%`} />
        <MetricRow icon={Clock} label="Dwell Time" value={`${selectedUld.dwellTimeHrs} hrs`} />
        <MetricRow
          icon={Satellite}
          label="Time Since Last Signal"
          value={`${selectedUld.timeSinceLastSignalHrs} hrs`}
        />
        <MetricRow icon={Route} label="Route Deviation Score" value={selectedUld.routeDeviationScore} />
        <MetricRow icon={Radio} label="NB Fail Count" value={selectedUld.nbFailCount} />
        <MetricRow icon={AlertTriangle} label="Shock Events" value={selectedUld.shockEvents} />
        <MetricRow icon={Thermometer} label="Temperature" value={`${selectedUld.temperatureC} °C`} />
      </div>

      <div className="mt-5 space-y-3">
        <ReasonList
          title="Critical Reasons"
          reasons={selectedUld.criticalReasons}
          tone="border-red-400/30 bg-red-500/10 text-red-200"
        />

        <ReasonList
          title="Early Warning Reasons"
          reasons={selectedUld.earlyWarningReasons}
          tone="border-amber-400/30 bg-amber-500/10 text-amber-200"
        />

        {(!selectedUld.criticalReasons || selectedUld.criticalReasons.length === 0) &&
          (!selectedUld.earlyWarningReasons || selectedUld.earlyWarningReasons.length === 0) && (
            <div className="rounded-xl border border-emerald-400/20 bg-emerald-500/10 p-4 text-sm text-emerald-200">
              No critical or early-warning reasons detected for this selected ULD.
            </div>
          )}
      </div>
    </div>
  )
}

export default UldDetailPanel