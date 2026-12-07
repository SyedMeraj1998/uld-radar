import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { getAlerts, loadDataset } from '../api/datasetApi'

const AlertStreamContext = createContext(null)

const SOUND_STORAGE_KEY = 'uld-alert-sound-enabled'

const fallbackContext = {
  allAlerts: [],
  visibleAlerts: [],
  latestAlert: null,
  isRunning: false,
  speedMs: 2500,
  setSpeedMs: () => {},
  loading: false,
  soundEnabled: true,
  toggleAlertSound: () => {},
  playTestAlertSound: () => {},
  stats: {
    totalAvailable: 0,
    streamedCount: 0,
    criticalCount: 0,
    warningCount: 0,
    satelliteCount: 0,
    completed: false,
  },
  pauseStream: () => {},
  resumeStream: () => {},
  resetStream: () => {},
}

let sharedAudioContext = null

function getAudioContext() {
  const AudioContext = window.AudioContext || window.webkitAudioContext

  if (!AudioContext) return null

  if (!sharedAudioContext) {
    sharedAudioContext = new AudioContext()
  }

  return sharedAudioContext
}

async function resumeAudioContextIfNeeded() {
  const audioContext = getAudioContext()

  if (!audioContext) return null

  if (audioContext.state === 'suspended') {
    await audioContext.resume()
  }

  return audioContext
}

function playDescendingSawtoothAlert(audioContext) {
  const oscillator = audioContext.createOscillator()
  const gainNode = audioContext.createGain()
  const filterNode = audioContext.createBiquadFilter()

  const now = audioContext.currentTime
  const duration = 0.72

  oscillator.type = 'sawtooth'

  // Descending alert sweep
  oscillator.frequency.setValueAtTime(1150, now)
  oscillator.frequency.exponentialRampToValueAtTime(520, now + duration)

  // Smooth volume envelope, not harsh
  gainNode.gain.setValueAtTime(0.0001, now)
  gainNode.gain.exponentialRampToValueAtTime(0.095, now + 0.04)
  gainNode.gain.setValueAtTime(0.095, now + 0.18)
  gainNode.gain.exponentialRampToValueAtTime(0.0001, now + duration)

  // Slightly soften sawtooth so it sounds professional
  filterNode.type = 'lowpass'
  filterNode.frequency.setValueAtTime(1800, now)
  filterNode.frequency.exponentialRampToValueAtTime(900, now + duration)

  oscillator.connect(filterNode)
  filterNode.connect(gainNode)
  gainNode.connect(audioContext.destination)

  oscillator.start(now)
  oscillator.stop(now + duration + 0.04)
}

async function playAlertSound() {
  try {
    const audioContext = await resumeAudioContextIfNeeded()

    if (!audioContext) return

    playDescendingSawtoothAlert(audioContext)
  } catch (error) {
    console.warn('Alert sound could not be played:', error)
  }
}

export function AlertStreamProvider({ children }) {
  const [allAlerts, setAllAlerts] = useState([])
  const [visibleAlerts, setVisibleAlerts] = useState([])
  const [latestAlert, setLatestAlert] = useState(null)
  const [isRunning, setIsRunning] = useState(true)
  const [speedMs, setSpeedMs] = useState(2500)
  const [loading, setLoading] = useState(true)

  const [soundEnabled, setSoundEnabled] = useState(() => {
    return localStorage.getItem(SOUND_STORAGE_KEY) !== 'false'
  })

  const lastSoundAlertKeyRef = useRef(null)

  useEffect(() => {
    localStorage.setItem(SOUND_STORAGE_KEY, String(soundEnabled))
  }, [soundEnabled])

  useEffect(() => {
    function unlockAudioOnFirstGesture() {
      if (localStorage.getItem(SOUND_STORAGE_KEY) !== 'false') {
        resumeAudioContextIfNeeded()
      }
    }

    window.addEventListener('click', unlockAudioOnFirstGesture, { once: true })
    window.addEventListener('keydown', unlockAudioOnFirstGesture, { once: true })

    return () => {
      window.removeEventListener('click', unlockAudioOnFirstGesture)
      window.removeEventListener('keydown', unlockAudioOnFirstGesture)
    }
  }, [])

  useEffect(() => {
    async function loadAlertData() {
      try {
        setLoading(true)

        await loadDataset()

        const data = await getAlerts({ limit: 'all' })
        const safeAlerts = Array.isArray(data) ? data : []

        setAllAlerts(safeAlerts)
        setVisibleAlerts([])
        setLatestAlert(null)
        lastSoundAlertKeyRef.current = null
      } catch (error) {
        console.error('Failed to load alert stream data:', error)
        setAllAlerts([])
        setVisibleAlerts([])
        setLatestAlert(null)
        lastSoundAlertKeyRef.current = null
      } finally {
        setLoading(false)
      }
    }

    loadAlertData()
  }, [])

  useEffect(() => {
    if (!isRunning || loading || allAlerts.length === 0) {
      return undefined
    }

    const timer = setInterval(() => {
      setVisibleAlerts((currentAlerts) => {
        if (currentAlerts.length >= allAlerts.length) {
          clearInterval(timer)
          return currentAlerts
        }

        const nextAlert = allAlerts[currentAlerts.length]
        const streamedAlert = {
          ...nextAlert,
          streamNumber: currentAlerts.length + 1,
          streamedAt: new Date().toLocaleTimeString(),
        }

        setLatestAlert(streamedAlert)

        return [streamedAlert, ...currentAlerts]
      })
    }, speedMs)

    return () => clearInterval(timer)
  }, [allAlerts, isRunning, loading, speedMs])

  useEffect(() => {
    if (!soundEnabled) return
    if (!isRunning) return
    if (!latestAlert?.streamNumber) return

    const alertKey = `${latestAlert.streamNumber}-${latestAlert.recordId || latestAlert.id}`

    if (lastSoundAlertKeyRef.current === alertKey) return

    lastSoundAlertKeyRef.current = alertKey
    playAlertSound()
  }, [
    latestAlert?.streamNumber,
    latestAlert?.recordId,
    latestAlert?.id,
    soundEnabled,
    isRunning,
  ])

  const stats = useMemo(() => {
    return {
      totalAvailable: allAlerts.length,
      streamedCount: visibleAlerts.length,
      criticalCount: visibleAlerts.filter((alert) => alert.status === 'Critical').length,
      warningCount: visibleAlerts.filter((alert) => alert.status === 'Operational Warning').length,
      satelliteCount: visibleAlerts.filter((alert) => Number(alert.satelliteTriggered) === 1).length,
      completed: allAlerts.length > 0 && visibleAlerts.length >= allAlerts.length,
    }
  }, [allAlerts, visibleAlerts])

  function pauseStream() {
    setIsRunning(false)
  }

  function resumeStream() {
    if (stats.completed) return
    setIsRunning(true)
  }

  function resetStream() {
    setVisibleAlerts([])
    setLatestAlert(null)
    lastSoundAlertKeyRef.current = null
    setIsRunning(true)
  }

  async function toggleAlertSound() {
    const nextValue = !soundEnabled
    setSoundEnabled(nextValue)

    if (nextValue) {
      await resumeAudioContextIfNeeded()
      playAlertSound()
    }
  }

  async function playTestAlertSound() {
    await playAlertSound()
  }

  const value = {
    allAlerts,
    visibleAlerts,
    latestAlert,
    isRunning,
    speedMs,
    setSpeedMs,
    loading,
    soundEnabled,
    toggleAlertSound,
    playTestAlertSound,
    stats,
    pauseStream,
    resumeStream,
    resetStream,
  }

  return (
    <AlertStreamContext.Provider value={value}>
      {children}
    </AlertStreamContext.Provider>
  )
}

export function useAlertStream() {
  const context = useContext(AlertStreamContext)
  return context || fallbackContext
}