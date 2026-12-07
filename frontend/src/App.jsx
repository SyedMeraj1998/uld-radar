import { Route, Routes } from 'react-router-dom'
import AppLayout from './components/layout/AppLayout'
import DashboardPage from './pages/DashboardPage'
import AlertsPage from './pages/AlertsPage'
import AnalyticsPage from './pages/AnalyticsPage'
import AiForecastPage from './pages/AiForecastPage'
import AIAgentPage from './pages/AIAgentPage'
import RecoverySimulationPage from './pages/RecoverySimulationPage'
import { AlertStreamProvider } from './context/AlertStreamContext'

function App() {
  return (
    <AlertStreamProvider>
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="/alerts" element={<AlertsPage />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route path="/ai-forecast" element={<AiForecastPage />} />
          <Route path="/ai-agent" element={<AIAgentPage />} />
          <Route path="/recovery-simulation" element={<RecoverySimulationPage />} />
        </Route>
      </Routes>
    </AlertStreamProvider>
  )
}

export default App