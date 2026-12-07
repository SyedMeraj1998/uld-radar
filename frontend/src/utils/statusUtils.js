export function getStatusTone(status) {
  const normalized = String(status || '').toLowerCase()

  if (normalized.includes('critical')) {
    return {
      label: 'Critical',
      text: 'text-red-300',
      bg: 'bg-red-500/15',
      border: 'border-red-400/30',
      marker: '#ef4444',
    }
  }

  if (normalized.includes('warning')) {
    return {
      label: 'Warning',
      text: 'text-amber-300',
      bg: 'bg-amber-500/15',
      border: 'border-amber-400/30',
      marker: '#f59e0b',
    }
  }

  return {
    label: 'Normal',
    text: 'text-emerald-300',
    bg: 'bg-emerald-500/15',
    border: 'border-emerald-400/30',
    marker: '#10b981',
  }
}

export function getLayerTone(layer) {
  const normalized = String(layer || '').toLowerCase()

  if (normalized.includes('rfid')) {
    return 'text-cyan-300 bg-cyan-500/10 border-cyan-400/20'
  }

  if (normalized.includes('ble')) {
    return 'text-violet-300 bg-violet-500/10 border-violet-400/20'
  }

  if (normalized.includes('nb')) {
    return 'text-emerald-300 bg-emerald-500/10 border-emerald-400/20'
  }

  if (normalized.includes('iridium') || normalized.includes('satellite')) {
    return 'text-amber-300 bg-amber-500/10 border-amber-400/20'
  }

  return 'text-slate-300 bg-slate-500/10 border-slate-400/20'
}

export function formatValue(value, fallback = 'N/A') {
  if (value === null || value === undefined || value === '') {
    return fallback
  }

  return value
}