import { useEffect, useMemo } from 'react'
import L from 'leaflet'
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet'
import { getAirportCoordinates } from '../../utils/airportCoordinates'

const TPE_AIRPORT_CODE = 'TPE'
const MAX_TPE_SAMPLE_DOTS = 100
const MAX_DESTINATION_DOTS = 1200

function ensureBlinkStyles() {
  const styleId = 'uld-map-blink-styles'

  if (document.getElementById(styleId)) return

  const style = document.createElement('style')
  style.id = styleId
  style.innerHTML = `
    @keyframes uldBlinkPulse {
      0% {
        transform: scale(1);
        opacity: 1;
      }
      50% {
        transform: scale(1.28);
        opacity: 0.62;
      }
      100% {
        transform: scale(1);
        opacity: 1;
      }
    }

    .uld-blink-marker {
      animation: uldBlinkPulse 0.85s infinite ease-in-out;
    }

    .airport-label-text {
      color: #ffffff !important;
      font-weight: 900 !important;
      text-shadow: 0 1px 2px rgba(0,0,0,0.9) !important;
    }

    .leaflet-popup-content-wrapper {
      background: #0f172a !important;
      color: #ffffff !important;
      border: 1px solid rgba(34, 211, 238, 0.28) !important;
      border-radius: 18px !important;
      box-shadow: 0 10px 30px rgba(15, 23, 42, 0.35) !important;
    }

    .leaflet-popup-content {
      color: #ffffff !important;
      margin: 14px 16px !important;
    }

    .leaflet-popup-content,
    .leaflet-popup-content * {
      color: #ffffff !important;
    }

    .leaflet-popup-tip {
      background: #0f172a !important;
    }

    .leaflet-container a.leaflet-popup-close-button {
      color: #ffffff !important;
      font-size: 18px !important;
      font-weight: 700 !important;
      padding: 6px 8px !important;
    }

    .leaflet-container a.leaflet-popup-close-button:hover {
      color: #22d3ee !important;
    }
  `
  document.head.appendChild(style)
}

function stableHash(text) {
  let hash = 0
  const value = String(text || '')

  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) >>> 0
  }

  return hash
}

function seededUnit(seed) {
  const x = Math.sin(seed) * 10000
  return x - Math.floor(x)
}

function getAirportLatLng(airportCode) {
  const airport = getAirportCoordinates(airportCode)

  if (!airport) return null

  const lat = Number(airport.lat ?? airport.latitude)
  const lng = Number(airport.lng ?? airport.longitude)

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null

  return {
    lat,
    lng,
    city: airport.city || airport.name || airportCode,
    country: airport.country || '',
  }
}

const airportPlotBounds = {
  TPE: { minLat: 25.066, maxLat: 25.091, minLng: 121.213, maxLng: 121.247 },

  HKG: { minLat: 22.302, maxLat: 22.318, minLng: 113.912, maxLng: 113.943 },
  NRT: { minLat: 35.756, maxLat: 35.788, minLng: 140.365, maxLng: 140.410 },
  HND: { minLat: 35.541, maxLat: 35.566, minLng: 139.762, maxLng: 139.802 },
  ICN: { minLat: 37.445, maxLat: 37.480, minLng: 126.405, maxLng: 126.460 },

  AMS: { minLat: 52.302, maxLat: 52.326, minLng: 4.728, maxLng: 4.785 },
  LHR: { minLat: 51.462, maxLat: 51.485, minLng: -0.475, maxLng: -0.425 },
  FRA: { minLat: 50.030, maxLat: 50.052, minLng: 8.535, maxLng: 8.595 },
  CDG: { minLat: 48.998, maxLat: 49.022, minLng: 2.520, maxLng: 2.575 },

  LAX: { minLat: 33.929, maxLat: 33.950, minLng: -118.421, maxLng: -118.386 },
  JFK: { minLat: 40.630, maxLat: 40.655, minLng: -73.805, maxLng: -73.770 },
  SFO: { minLat: 37.613, maxLat: 37.632, minLng: -122.392, maxLng: -122.365 },
  ORD: { minLat: 41.962, maxLat: 41.986, minLng: -87.935, maxLng: -87.890 },
  ANC: { minLat: 61.166, maxLat: 61.184, minLng: -150.025, maxLng: -149.965 },

  SIN: { minLat: 1.350, maxLat: 1.378, minLng: 103.975, maxLng: 104.005 },
  BKK: { minLat: 13.680, maxLat: 13.710, minLng: 100.730, maxLng: 100.775 },
  KUL: { minLat: 2.730, maxLat: 2.765, minLng: 101.690, maxLng: 101.725 },
  MNL: { minLat: 14.500, maxLat: 14.522, minLng: 121.002, maxLng: 121.028 },

  PVG: { minLat: 31.130, maxLat: 31.158, minLng: 121.785, maxLng: 121.830 },
  PEK: { minLat: 40.060, maxLat: 40.095, minLng: 116.575, maxLng: 116.620 },
  CAN: { minLat: 23.375, maxLat: 23.410, minLng: 113.270, maxLng: 113.320 },
  SZX: { minLat: 22.625, maxLat: 22.655, minLng: 113.790, maxLng: 113.825 },

  DXB: { minLat: 25.240, maxLat: 25.268, minLng: 55.342, maxLng: 55.385 },
  DOH: { minLat: 25.258, maxLat: 25.288, minLng: 51.588, maxLng: 51.625 },

  SYD: { minLat: -33.948, maxLat: -33.922, minLng: 151.160, maxLng: 151.192 },
  MEL: { minLat: -37.682, maxLat: -37.658, minLng: 144.825, maxLng: 144.862 },
}

function getPlotBounds(airportCode) {
  const upper = String(airportCode || '').toUpperCase()

  if (airportPlotBounds[upper]) {
    return airportPlotBounds[upper]
  }

  const airport = getAirportLatLng(upper)

  if (!airport) return null

  return {
    minLat: airport.lat - 0.008,
    maxLat: airport.lat + 0.008,
    minLng: airport.lng - 0.012,
    maxLng: airport.lng + 0.012,
  }
}

function getAirportLabelPosition(airportCode, count) {
  const airport = getAirportLatLng(airportCode)
  const bounds = getPlotBounds(airportCode)

  if (!airport || !bounds) return null

  const latSpan = bounds.maxLat - bounds.minLat
  const lngSpan = bounds.maxLng - bounds.minLng

  let lat = bounds.maxLat + latSpan * 0.75
  let lng = bounds.maxLng + lngSpan * 0.75

  if (String(airportCode).toUpperCase() === 'TPE') {
    lat = bounds.minLat - latSpan * 1.0
    lng = bounds.minLng - lngSpan * 0.6
  }

  if (String(airportCode).toUpperCase() === 'HKG') {
    lat = bounds.minLat - latSpan * 0.85
    lng = bounds.maxLng + lngSpan * 0.65
  }

  if (String(airportCode).toUpperCase() === 'AMS') {
    lat = bounds.maxLat + latSpan * 0.65
    lng = bounds.maxLng + lngSpan * 0.65
  }

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null

  return {
    lat,
    lng,
    airportCode,
    count,
  }
}

function getRandomClusterPosition(record, airportCodeOverride = null) {
  const plotAirport =
    airportCodeOverride ||
    record?.destinationAirport ||
    record?.currentAirport ||
    record?.originAirport

  const airport = getAirportLatLng(plotAirport)

  if (!airport) return null

  const bounds = getPlotBounds(plotAirport)

  if (!bounds) return null

  const key = `${record.id}-${record.recordId}-${record.flightNumber}-${plotAirport}`
  const hash = stableHash(key)

  const randomLat = 0.06 + seededUnit(hash + 17) * 0.88
  const randomLng = 0.06 + seededUnit(hash + 47) * 0.88

  const lat = bounds.minLat + randomLat * (bounds.maxLat - bounds.minLat)
  const lng = bounds.minLng + randomLng * (bounds.maxLng - bounds.minLng)

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null

  return {
    lat,
    lng,
    baseLat: airport.lat,
    baseLng: airport.lng,
    city: airport.city,
    country: airport.country,
    airportCode: plotAirport,
  }
}

function getRiskColor(status) {
  if (status === 'Critical') return '#ef4444'
  if (status === 'Operational Warning') return '#f59e0b'
  return '#10b981'
}

function createUldDotIcon(record, selectedUld, options = {}) {
  const isSelected =
    selectedUld?.recordId === record.recordId || selectedUld?.id === record.id

  const forceGreen = options.forceGreen === true
  const sizeMode = options.sizeMode || 'normal'

  const color = forceGreen ? '#10b981' : getRiskColor(record.status)
  const size = isSelected ? 22 : sizeMode === 'tpe' ? 10 : 12
  const glow = isSelected ? 24 : sizeMode === 'tpe' ? 8 : 10

  return L.divIcon({
    className: '',
    html: `
      <div
        class="${isSelected ? 'uld-blink-marker' : ''}"
        style="
          width:${size}px;
          height:${size}px;
          border-radius:999px;
          background:${color};
          border:${isSelected ? '3px' : '2px'} solid white;
          box-shadow:0 0 ${glow}px ${color};
        "
      ></div>
    `,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  })
}

function createAirportLabelIcon(airport, count, options = {}) {
  const showCount = options.showCount !== false
  const labelText = showCount ? `${airport} · ${count}` : airport

  return L.divIcon({
    className: '',
    html: `
      <div style="
        min-width:${showCount ? '82px' : '56px'};
        padding:7px 12px;
        border-radius:999px;
        background:#020617;
        color:#ffffff !important;
        border:1px solid rgba(34,211,238,0.75);
        box-shadow:0 0 16px rgba(34,211,238,0.45), 0 6px 16px rgba(15,23,42,0.35);
        font-size:12px;
        font-weight:900;
        text-align:center;
        white-space:nowrap;
        letter-spacing:0.02em;
        line-height:1;
      ">
        <span class="airport-label-text" style="color:#ffffff !important;">
          ${labelText}
        </span>
      </div>
    `,
    iconSize: [showCount ? 104 : 70, 28],
    iconAnchor: [showCount ? 52 : 35, 14],
  })
}

function MapAutoFocus({ selectedUld, destinationFilter }) {
  const map = useMap()

  useEffect(() => {
    const shouldFocusSelected = Boolean(selectedUld?.selectedAt)

    if (shouldFocusSelected) {
      const focusAirport =
        String(selectedUld?.mapFocusAirport || '').toUpperCase() ||
        String(selectedUld?.destinationAirport || '').toUpperCase() ||
        String(selectedUld?.currentAirport || '').toUpperCase()

      const position = getRandomClusterPosition(selectedUld, focusAirport || null)

      if (position) {
        const currentZoom = map.getZoom()
        const nextZoom = Math.max(currentZoom, 10)

        map.flyTo([position.lat, position.lng], nextZoom, {
          animate: true,
          duration: 0.85,
        })
      }

      return
    }

    if (destinationFilter && destinationFilter !== 'All') {
      const destination = getAirportLatLng(destinationFilter)

      if (destination) {
        const currentZoom = map.getZoom()
        const nextZoom = Math.max(currentZoom, 9)

        map.flyTo([destination.lat, destination.lng], nextZoom, {
          animate: true,
          duration: 0.85,
        })
      }
    }
  }, [map, selectedUld, selectedUld?.selectedAt, selectedUld?.mapFocusAirport, destinationFilter])

  return null
}

function buildSampleRecords(records, limit) {
  if (records.length <= limit) return records

  const step = Math.max(1, Math.floor(records.length / limit))
  const sampled = []

  for (let i = 0; i < records.length && sampled.length < limit; i += step) {
    sampled.push(records[i])
  }

  return sampled
}

function UldMap({
  records,
  selectedUld,
  onSelectUld,
  destinationFilter = 'All',
}) {
  useEffect(() => {
    ensureBlinkStyles()
  }, [])

  const destinationRecords = useMemo(() => {
    const sampledRecords = buildSampleRecords(records, MAX_DESTINATION_DOTS)

    return sampledRecords
      .map((record) => {
        const position = getRandomClusterPosition(record)

        if (!position) return null

        return {
          ...record,
          mapLat: position.lat,
          mapLng: position.lng,
          destinationCity: position.city,
          destinationCountry: position.country,
          destinationBaseLat: position.baseLat,
          destinationBaseLng: position.baseLng,
          destinationAirportCode: position.airportCode,
          markerRole: 'destination',
          mapFocusAirport: record.destinationAirport,
        }
      })
      .filter(Boolean)
  }, [records])

  const tpeRecords = useMemo(() => {
    const tpeSourceRecords = records.filter((record) => {
      return (
        String(record.originAirport || '').toUpperCase() === TPE_AIRPORT_CODE ||
        String(record.currentAirport || '').toUpperCase() === TPE_AIRPORT_CODE
      )
    })

    const normalOrFreshTpeRecords = tpeSourceRecords.filter((record) => {
      return String(record.status || '').toLowerCase() === 'normal'
    })

    const sourceForDisplay =
      normalOrFreshTpeRecords.length >= MAX_TPE_SAMPLE_DOTS
        ? normalOrFreshTpeRecords
        : tpeSourceRecords

    const sampledTpeRecords = buildSampleRecords(sourceForDisplay, MAX_TPE_SAMPLE_DOTS)

    return sampledTpeRecords
      .map((record) => {
        const position = getRandomClusterPosition(record, TPE_AIRPORT_CODE)

        if (!position) return null

        return {
          ...record,
          status: 'Normal',
          mapLat: position.lat,
          mapLng: position.lng,
          destinationCity: position.city,
          destinationCountry: position.country,
          destinationBaseLat: position.baseLat,
          destinationBaseLng: position.baseLng,
          destinationAirportCode: TPE_AIRPORT_CODE,
          markerRole: 'tpe',
          mapFocusAirport: TPE_AIRPORT_CODE,
        }
      })
      .filter(Boolean)
  }, [records])

  const destinationGroups = useMemo(() => {
    const grouped = {}

    records.forEach((record) => {
      const destination = record.destinationAirport || 'Unknown'

      if (!grouped[destination]) {
        grouped[destination] = {
          destination,
          count: 0,
        }
      }

      grouped[destination].count += 1
    })

    return Object.values(grouped)
      .map((group) => {
        const labelPosition = getAirportLabelPosition(group.destination, group.count)

        if (!labelPosition) return null

        return {
          ...group,
          lat: labelPosition.lat,
          lng: labelPosition.lng,
        }
      })
      .filter((group) => group && Number.isFinite(group.lat) && Number.isFinite(group.lng))
  }, [records])

  const tpeLabel = useMemo(() => {
    const position = getAirportLabelPosition(TPE_AIRPORT_CODE, tpeRecords.length)

    if (!position) return null

    return position
  }, [tpeRecords.length])

  const center = useMemo(() => {
    if (selectedUld?.selectedAt) {
      const focusAirport =
        String(selectedUld?.mapFocusAirport || '').toUpperCase() ||
        String(selectedUld?.destinationAirport || '').toUpperCase()

      const position = getRandomClusterPosition(selectedUld, focusAirport || null)

      if (position) {
        return [position.lat, position.lng]
      }
    }

    if (destinationFilter !== 'All') {
      const destination = getAirportLatLng(destinationFilter)

      if (destination) {
        return [destination.lat, destination.lng]
      }
    }

    return [25.6, 126.8]
  }, [selectedUld, destinationFilter])

  const zoom = destinationFilter !== 'All' || selectedUld?.selectedAt ? 9 : 4

  function handleSelectRecord(record, focusAirport) {
    onSelectUld({
      ...record,
      mapFocusAirport: focusAirport,
      selectedAt: Date.now(),
    })
  }

  return (
    <div className="relative h-[680px] overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 shadow-xl shadow-black/20">
      <MapContainer center={center} zoom={zoom} scrollWheelZoom className="z-0">
        <MapAutoFocus selectedUld={selectedUld} destinationFilter={destinationFilter} />

        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {tpeLabel && (
          <Marker
            key="label-tpe"
            position={[tpeLabel.lat, tpeLabel.lng]}
            icon={createAirportLabelIcon(TPE_AIRPORT_CODE, tpeRecords.length, {
              showCount: false,
            })}
          />
        )}

        {destinationGroups.map((group) => (
          <Marker
            key={`label-${group.destination}`}
            position={[group.lat, group.lng]}
            icon={createAirportLabelIcon(group.destination, group.count)}
          />
        ))}

        {tpeRecords.map((record, index) => (
          <Marker
            key={`tpe-${record.id}-${record.recordId}-${index}`}
            position={[record.mapLat, record.mapLng]}
            icon={createUldDotIcon(record, selectedUld, {
              sizeMode: 'tpe',
              forceGreen: true,
            })}
            eventHandlers={{
              click: () => handleSelectRecord(record, TPE_AIRPORT_CODE),
            }}
          >
            <Popup>
              <div className="min-w-64" style={{ color: '#ffffff' }}>
                <p className="text-sm font-bold" style={{ color: '#ffffff' }}>
                  {record.id}
                </p>

                <p className="mt-1 text-xs" style={{ color: '#ffffff' }}>
                  Airport: TPE
                </p>

                <p className="mt-1 text-xs" style={{ color: '#ffffff' }}>
                  Display status: Fresh / Normal
                </p>

                <p className="mt-1 text-xs" style={{ color: '#ffffff' }}>
                  Flight: {record.flightNumber}
                </p>

                <p className="mt-1 text-xs" style={{ color: '#ffffff' }}>
                  Route: {record.originAirport} → {record.destinationAirport}
                </p>

                <div
                  className="mt-2 rounded-lg px-2 py-1 text-xs font-semibold"
                  style={{
                    color: '#ffffff',
                    border: '1px solid #10b981',
                    backgroundColor: 'rgba(15, 23, 42, 0.35)',
                  }}
                >
                  TPE Display: Fresh
                </div>

                <p className="mt-2 text-xs" style={{ color: '#ffffff' }}>
                  Stage: {record.uldLoadStatus}
                </p>

                <p className="mt-1 text-xs" style={{ color: '#ffffff' }}>
                  Flight Status: {record.flightStatus}
                </p>

                <button
                  onClick={() => handleSelectRecord(record, TPE_AIRPORT_CODE)}
                  className="mt-3 rounded-lg bg-cyan-500 px-3 py-1 text-xs font-semibold text-slate-950"
                >
                  View Details
                </button>
              </div>
            </Popup>
          </Marker>
        ))}

        {destinationRecords.map((record, index) => (
          <Marker
            key={`destination-${record.id}-${record.recordId}-${index}`}
            position={[record.mapLat, record.mapLng]}
            icon={createUldDotIcon(record, selectedUld)}
            eventHandlers={{
              click: () => handleSelectRecord(record, record.destinationAirport),
            }}
          >
            <Popup>
              <div className="min-w-64" style={{ color: '#ffffff' }}>
                <p className="text-sm font-bold" style={{ color: '#ffffff' }}>
                  {record.id}
                </p>

                <p className="mt-1 text-xs" style={{ color: '#ffffff' }}>
                  Flight: {record.flightNumber}
                </p>

                <p className="mt-1 text-xs" style={{ color: '#ffffff' }}>
                  Route: {record.originAirport} → {record.destinationAirport}
                </p>

                <div
                  className="mt-2 rounded-lg px-2 py-1 text-xs font-semibold"
                  style={{
                    color: '#ffffff',
                    border: `1px solid ${getRiskColor(record.status)}`,
                    backgroundColor: 'rgba(15, 23, 42, 0.35)',
                  }}
                >
                  Risk: {record.status}
                </div>

                <p className="mt-2 text-xs" style={{ color: '#ffffff' }}>
                  Destination: {record.destinationCity}
                </p>

                <p className="mt-1 text-xs" style={{ color: '#ffffff' }}>
                  Stage: {record.uldLoadStatus}
                </p>

                <p className="mt-1 text-xs" style={{ color: '#ffffff' }}>
                  Flight Status: {record.flightStatus}
                </p>

                <button
                  onClick={() => handleSelectRecord(record, record.destinationAirport)}
                  className="mt-3 rounded-lg bg-cyan-500 px-3 py-1 text-xs font-semibold text-slate-950"
                >
                  View Details
                </button>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  )
}

export default UldMap