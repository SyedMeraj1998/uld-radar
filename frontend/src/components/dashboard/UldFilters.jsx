import { RotateCcw, Search } from 'lucide-react'

function UldFilters({
  searchTerm,
  setSearchTerm,
  statusFilter,
  setStatusFilter,
  layerFilter,
  setLayerFilter,
  destinationFilter,
  setDestinationFilter,
  loadStatusFilter,
  setLoadStatusFilter,
  destinationOptions,
  uldOptions,
  onClearFilters,
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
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
              list="uld-search-suggestions"
              placeholder="ULD ID, Flight No, Airport"
              className="w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
            />
          </div>

          <datalist id="uld-search-suggestions">
            {uldOptions.map((uld) => (
              <option key={uld.value} value={uld.searchValue}>
                {uld.label}
              </option>
            ))}
          </datalist>
        </div>

        <div>
          <label className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
            Risk Status
          </label>

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none"
          >
            <option value="All">All Status</option>
            <option value="Normal">Normal</option>
            <option value="Operational Warning">Operational Warning</option>
            <option value="Critical">Critical</option>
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
            <option value="All">All Airports</option>
            {destinationOptions.map((airport) => (
              <option key={airport} value={airport}>
                {airport}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
            ULD Stage
          </label>

          <select
            value={loadStatusFilter}
            onChange={(event) => setLoadStatusFilter(event.target.value)}
            className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none"
          >
            <option value="All">All Stages</option>
            <option value="Assigned">Assigned</option>
            <option value="Loaded">Loaded</option>
            <option value="In Transit">In Transit</option>
            <option value="Empty">Empty</option>
            <option value="Exception">Exception</option>
          </select>
        </div>
      </div>

      <div className="mt-4 flex justify-end">
        <button
          type="button"
          onClick={onClearFilters}
          className="flex w-fit items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 transition hover:border-cyan-300 hover:bg-cyan-50 hover:text-cyan-700"
        >
          <RotateCcw size={14} />
          Clear Filters
        </button>
      </div>
    </div>
  )
}

export default UldFilters