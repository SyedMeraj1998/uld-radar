import axios from 'axios'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000'

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
})

export async function loadDataset() {
  const response = await api.get('/api/dataset/load')
  return response.data
}

export async function getDatasetSummary() {
  const response = await api.get('/api/dataset/summary')

  if (response.data?.summary) {
    return response.data.summary
  }

  return response.data
}

export async function getUldRecords(options = {}) {
  const params = {}

  if (options.limit) params.limit = options.limit
  if (options.status) params.status = options.status
  if (options.technology) params.technology = options.technology
  if (options.search) params.search = options.search

  if (options.destination) params.destination = options.destination
  if (options.stage) params.stage = options.stage

  if (options.airport) params.destination = options.airport
  if (options.flightNumber) params.flightNumber = options.flightNumber
  if (options.loadStatus) params.stage = options.loadStatus

  const response = await api.get('/api/dataset/ulds', { params })

  if (Array.isArray(response.data)) return response.data
  if (Array.isArray(response.data?.data)) return response.data.data
  if (Array.isArray(response.data?.ulds)) return response.data.ulds
  if (Array.isArray(response.data?.records)) return response.data.records

  return []
}

export async function getAlerts(options = {}) {
  const params = {}

  if (options.limit) params.limit = options.limit
  if (options.status) params.status = options.status
  if (options.technology) params.technology = options.technology
  if (options.search) params.search = options.search

  if (options.destination) params.destination = options.destination

  if (options.airport) params.destination = options.airport
  if (options.flightNumber) params.flightNumber = options.flightNumber
  if (options.loadStatus) params.loadStatus = options.loadStatus

  const response = await api.get('/api/dataset/alerts', { params })

  if (Array.isArray(response.data)) return response.data
  if (Array.isArray(response.data?.data)) return response.data.data
  if (Array.isArray(response.data?.alerts)) return response.data.alerts

  return []
}

export async function getAirportInventory() {
  const response = await api.get('/api/dataset/airports')

  if (Array.isArray(response.data)) return response.data
  if (Array.isArray(response.data?.data)) return response.data.data

  return []
}

export async function getForecast() {
  const response = await api.get('/api/dataset/forecast')

  if (Array.isArray(response.data)) return response.data
  if (Array.isArray(response.data?.data)) return response.data.data

  return []
}

export async function getMlAirportDemandForecast() {
  const response = await api.get('/api/dataset/forecast/airport-demand-ml')

  if (response.data) {
    return response.data
  }

  return {
    success: false,
    model: null,
    data: [],
  }
}

export async function getMlTrainingData() {
  const response = await api.get('/api/dataset/ml-training-data')

  if (response.data) {
    return response.data
  }

  return {
    success: false,
    count: 0,
    data: [],
  }
}

export async function investigateUldWithAiAgent(uld) {
  const response = await api.post('/api/ai-agent/investigate', {
    uld,
  })

  return response.data
}

export async function sendAiAgentReportEmail({
  to,
  approvedBy,
  uld,
  id,
  recordId,
}) {
  const payload = {
    to,
    approvedBy,
  }

  if (uld) {
    payload.uld = uld
  }

  if (id) {
    payload.id = id
  }

  if (recordId) {
    payload.recordId = recordId
  }

  const response = await api.post('/api/ai-agent/email-report', payload)

  return response.data
}

export async function getAiAgentEmailActionLog() {
  const response = await api.get('/api/ai-agent/email-action-log')

  if (response.data) {
    return response.data
  }

  return {
    success: false,
    count: 0,
    data: [],
  }
}

export async function getAiAgentSystemSummary() {
  const response = await api.get('/api/ai-agent/system-summary')
  return response.data
}

export async function getAiAgentPriorityQueue(limit = 50) {
  const response = await api.get('/api/ai-agent/priority-queue', {
    params: {
      limit,
    },
  })

  return response.data
}

export async function getAiAgentMissionQueue(limit = 20, priorityLimit = 1000) {
  const response = await api.get('/api/ai-agent/mission-queue', {
    params: {
      limit,
      priorityLimit,
    },
  })

  return response.data
}

export default api