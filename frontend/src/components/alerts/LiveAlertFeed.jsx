import { AlertTriangle, Pause, Play, RotateCcw, Satellite, ShieldAlert } from 'lucide-react'
import { useAlertStream } from '../../context/AlertStreamContext'

function getAlertTone(status) {
  if (status === 'Critical') {
    return {
      border: 'border-red-200',
      bg: 'bg-red-50',
      text: 'text-red-700',
      icon: ShieldAlert,
      badge: 'bg-red-100 text-red-700 border-red-200',
    }
  }

  return {
    border: 'border-amber-200',
    bg: 'bg-amber-50',
    text: 'text-amber-700',
    icon: AlertTriangle,
    badge: 'bg-amber-100 text-amber-700 border-amber-200',
  }
}

function LiveAlertFeed() {
  const {
    visibleAlerts,
    latestAlert,
    isRunning,
    speedMs,
    setSpeedMs,
    stats,
    pauseStream,
    resumeStream,
    resetStream,
    loading,
  } = useAlertStream()

  const latestTone = getAlertTone(latestAlert?.status)
  const LatestIcon = latestTone.icon

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-3 w-3 rounded-full bg-red-500 animate-pulse" />
            <h2 className="text-lg font-bold text-slate-900">Live Alert Simulation</h2>
          </div>

          <p className="mt-2 text-sm leading-6 text-slate-600">
            Backend alert records are streamed one by one to demonstrate real-time ULD monitoring.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={speedMs}
            onChange={(event) => setSpeedMs(Number(event.target.value))}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none"
          >
            <option value={1000}>1 sec</option>
            <option value={2500}>2.5 sec</option>
            <option value={5000}>5 sec</option>
            <option value={10000}>10 sec</option>
          </select>

          {isRunning ? (
            <button
              type="button"
              onClick={pauseStream}
              className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <Pause size={14} />
              Pause
            </button>
          ) : (
            <button
              type="button"
              onClick={resumeStream}
              className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100"
            >
              <Play size={14} />
              Resume
            </button>
          )}

          <button
            type="button"
            onClick={resetStream}
            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <RotateCcw size={14} />
            Reset
          </button>
        </div>
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <p className="text-xs text-slate-500">Notification Count</p>
          <p className="mt-2 text-3xl font-bold text-slate-900">{stats.streamedCount}</p>
          <p className="mt-1 text-xs text-slate-500">of {stats.totalAvailable} alerts</p>
        </div>

        <div className="rounded-xl border border-red-200 bg-red-50 p-4">
          <p className="text-xs text-red-600">Critical Streamed</p>
          <p className="mt-2 text-3xl font-bold text-red-700">{stats.criticalCount}</p>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
          <p className="text-xs text-amber-600">Warnings Streamed</p>
          <p className="mt-2 text-3xl font-bold text-amber-700">{stats.warningCount}</p>
        </div>

        <div className="rounded-xl border border-violet-200 bg-violet-50 p-4">
          <div className="flex items-center gap-2 text-violet-700">
            <Satellite size={16} />
            <p className="text-xs">Satellite Subset</p>
          </div>
          <p className="mt-2 text-3xl font-bold text-violet-700">{stats.satelliteCount}</p>
        </div>
      </div>

      <div className="mt-5 grid gap-4 xl:grid-cols-[380px_1fr]">
        <div className={`rounded-2xl border p-4 ${latestTone.border} ${latestTone.bg}`}>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
            Latest Notification
          </p>

          {loading ? (
            <p className="mt-4 text-sm text-slate-500">Loading alert stream...</p>
          ) : latestAlert ? (
            <div className="mt-4">
              <div className="flex items-start gap-3">
                <div className={`rounded-xl p-3 ${latestTone.badge}`}>
                  <LatestIcon size={20} />
                </div>

                <div>
                  <p className={`text-sm font-bold ${latestTone.text}`}>
                    Alert #{latestAlert.streamNumber} · {latestAlert.status}
                  </p>
                  <p className="mt-1 text-xl font-bold text-slate-900">{latestAlert.id}</p>
                  <p className="mt-1 text-sm text-slate-600">
                    Flight {latestAlert.flightNumber || 'N/A'} · {latestAlert.originAirport} →{' '}
                    {latestAlert.destinationAirport}
                  </p>
                </div>
              </div>

              <div className="mt-4 rounded-xl border border-white/70 bg-white/75 p-3 text-sm text-slate-700">
                <p>
                  <span className="font-semibold">Stage:</span>{' '}
                  {latestAlert.uldLoadStatus || 'N/A'}
                </p>
                <p className="mt-1">
                  <span className="font-semibold">Layer:</span>{' '}
                  {latestAlert.technologyLayer || 'N/A'}
                </p>
                <p className="mt-1">
                  <span className="font-semibold">Time:</span> {latestAlert.streamedAt}
                </p>
              </div>
            </div>
          ) : (
            <p className="mt-4 text-sm text-slate-500">
              Waiting for first alert notification...
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-slate-900">Recent Alert Feed</p>
              <p className="mt-1 text-xs text-slate-500">Latest 8 streamed notifications</p>
            </div>

            <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600">
              {isRunning ? 'Running' : 'Paused'}
            </span>
          </div>

          <div className="mt-4 max-h-72 space-y-2 overflow-auto">
            {visibleAlerts.slice(0, 8).map((alert) => {
              const tone = getAlertTone(alert.status)

              return (
                <div
                  key={`${alert.recordId}-${alert.streamNumber}`}
                  className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-4 py-3"
                >
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      #{alert.streamNumber} · {alert.id}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {alert.flightNumber || 'N/A'} · {alert.originAirport} →{' '}
                      {alert.destinationAirport} · {alert.uldLoadStatus || 'N/A'}
                    </p>
                  </div>

                  <span className={`rounded-full border px-3 py-1 text-xs font-bold ${tone.badge}`}>
                    {alert.status}
                  </span>
                </div>
              )
            })}

            {visibleAlerts.length === 0 && (
              <div className="rounded-xl border border-slate-200 bg-white px-4 py-8 text-center text-sm text-slate-500">
                No alert notification streamed yet.
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}

export default LiveAlertFeed