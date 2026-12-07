import { useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  Bot,
  CheckCircle2,
  ClipboardCheck,
  Database,
  Download,
  FileText,
  Loader2,
  Mail,
  Plane,
  RefreshCcw,
  Send,
  ShieldAlert,
  Sparkles,
  UserCheck,
} from 'lucide-react'
import {
  getAiAgentMissionQueue,
  investigateUldWithAiAgent,
  loadDataset,
  sendAiAgentReportEmail,
} from '../api/datasetApi'

function StatusCard({ title, value, subtitle, icon: Icon, tone = 'cyan' }) {
  const toneClasses = {
    cyan: 'border-cyan-200 bg-cyan-50 text-cyan-700',
    emerald: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    violet: 'border-violet-200 bg-violet-50 text-violet-700',
    amber: 'border-amber-200 bg-amber-50 text-amber-700',
    red: 'border-red-200 bg-red-50 text-red-700',
  }

  return (
    <div className={`rounded-2xl border p-4 shadow-sm ${toneClasses[tone]}`}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em]">{title}</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">{value}</p>
          {subtitle && <p className="mt-2 text-xs leading-5 text-slate-600">{subtitle}</p>}
        </div>

        <div className="rounded-xl bg-white/80 p-2.5 ring-1 ring-white">
          <Icon size={20} />
        </div>
      </div>
    </div>
  )
}

function SeverityBadge({ severity }) {
  const value = String(severity || '').toLowerCase()

  let classes = 'border-slate-200 bg-slate-50 text-slate-700'

  if (value.includes('urgent')) {
    classes = 'border-red-200 bg-red-50 text-red-700'
  } else if (value.includes('high')) {
    classes = 'border-amber-200 bg-amber-50 text-amber-700'
  } else if (value.includes('watch')) {
    classes = 'border-cyan-200 bg-cyan-50 text-cyan-700'
  }

  return (
    <span className={`rounded-full border px-2.5 py-1 text-[11px] font-bold ${classes}`}>
      {severity || 'N/A'}
    </span>
  )
}

function ScoreBadge({ score, label = '' }) {
  const value = Number(score) || 0

  let classes = 'border-slate-200 bg-slate-50 text-slate-700'

  if (value >= 85) {
    classes = 'border-red-200 bg-red-50 text-red-700'
  } else if (value >= 70) {
    classes = 'border-amber-200 bg-amber-50 text-amber-700'
  } else if (value >= 50) {
    classes = 'border-cyan-200 bg-cyan-50 text-cyan-700'
  }

  return (
    <span className={`rounded-full border px-2.5 py-1 text-[11px] font-bold ${classes}`}>
      {label ? `${label} ${value}` : value}
    </span>
  )
}

function InfoList({ title, items, tone = 'slate', limit = 6 }) {
  if (!Array.isArray(items) || items.length === 0) return null

  const toneClasses = {
    slate: 'border-slate-200 bg-slate-50 text-slate-700',
    cyan: 'border-cyan-200 bg-cyan-50 text-cyan-700',
    red: 'border-red-200 bg-red-50 text-red-700',
    emerald: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    amber: 'border-amber-200 bg-amber-50 text-amber-700',
  }

  return (
    <div className={`rounded-xl border p-4 ${toneClasses[tone]}`}>
      <p className="text-sm font-bold text-slate-900">{title}</p>
      <ul className="mt-2 space-y-1.5 text-xs leading-5">
        {items.slice(0, limit).map((item, index) => (
          <li key={`${title}-${index}`}>• {item}</li>
        ))}
      </ul>
    </div>
  )
}

function buildMissionReportHtml({ missionData, selectedMission, selectedCase, agentReport }) {
  const summary = missionData?.missionSummary || {}
  const managerBrief = missionData?.managerBrief || {}
  const missionQueue = Array.isArray(missionData?.missionQueue)
    ? missionData.missionQueue.slice(0, 10)
    : []

  const missionRows = missionQueue
    .map(
      (mission) => `
        <tr>
          <td>${mission.rank}</td>
          <td>${mission.missionTitle}</td>
          <td>${mission.missionType}</td>
          <td>${mission.airport}</td>
          <td>${mission.severity}</td>
          <td>${mission.missionScore}</td>
          <td>${mission.caseCount}</td>
          <td>${mission.recommendedHumanAction}</td>
        </tr>
      `
    )
    .join('')

  const selectedCasesRows = (selectedMission?.cases || [])
    .slice(0, 20)
    .map(
      (item) => `
        <tr>
          <td>${item.id}</td>
          <td>${item.recordId}</td>
          <td>${item.status}</td>
          <td>${item.flightNumber || 'N/A'}</td>
          <td>${item.originAirport || 'N/A'} → ${item.destinationAirport || 'N/A'}</td>
          <td>${item.currentAirport || 'N/A'}</td>
          <td>${item.riskScore}</td>
          <td>${item.priority}</td>
          <td>${item.recommendedHumanAction}</td>
        </tr>
      `
    )
    .join('')

  const focusItems =
    managerBrief?.recommendedFocus?.map((item) => `<li>${item}</li>`).join('') ||
    '<li>No manager focus generated.</li>'

  const caseReasons =
    selectedCase?.keyReasons?.map((item) => `<li>${item}</li>`).join('') ||
    '<li>No selected ULD risk evidence available.</li>'

  const reportReasons =
    agentReport?.riskReasons?.map((item) => `<li>${item}</li>`).join('') ||
    '<li>No AI Agent investigation generated.</li>'

  const reportActions =
    agentReport?.recommendedActions?.map((item) => `<li>${item}</li>`).join('') ||
    '<li>No AI Agent recommended actions generated.</li>'

  const generatedAt = new Date().toLocaleString()

  return `
    <html>
      <head>
        <meta charset="utf-8" />
        <title>AI Agent Manager Mission Report</title>
        <style>
          body { font-family: Arial, sans-serif; color: #0f172a; line-height: 1.5; }
          h1 { color: #0e7490; }
          h2 { margin-top: 24px; color: #1e293b; }
          table { border-collapse: collapse; width: 100%; margin-top: 12px; }
          th, td { border: 1px solid #cbd5e1; padding: 8px; font-size: 12px; vertical-align: top; }
          th { background: #ecfeff; color: #0e7490; }
          .box { border: 1px solid #cbd5e1; padding: 12px; margin-top: 12px; border-radius: 8px; }
          .note { background: #f8fafc; border-left: 4px solid #0e7490; padding: 10px; }
        </style>
      </head>

      <body>
        <h1>AI Agent Manager Mission Report</h1>
        <p><strong>Generated:</strong> ${generatedAt}</p>
        <p><strong>System:</strong> Hybrid ULD Tracking System</p>

        <div class="note">
          <strong>Human-in-the-loop statement:</strong>
          The AI Agent groups exception cases into operational missions and prepares action packages.
          Final recovery, verification, and escalation decisions remain human-approved.
        </div>

        <h2>1. Executive Summary</h2>
        <p>${managerBrief.summary || 'The AI Agent scanned exception cases and prepared mission-level operational priorities.'}</p>

        <h2>2. Full Dataset Mission Scan</h2>
        <ul>
          <li>Scanned dataset size: ${summary.scannedDatasetSize ?? 'N/A'}</li>
          <li>Active exception cases: ${summary.activeExceptionCases ?? 'N/A'}</li>
          <li>Total mission groups generated: ${summary.totalMissions ?? 'N/A'}</li>
          <li>Urgent mission groups: ${summary.urgentMissions ?? 'N/A'}</li>
          <li>High-review mission groups: ${summary.highReviewMissions ?? 'N/A'}</li>
          <li>Watch mission groups: ${summary.watchMissions ?? 'N/A'}</li>
          <li>Human approval pending: ${summary.humanApprovalPending ?? 'N/A'}</li>
        </ul>

        <h2>3. Manager Focus</h2>
        <ul>${focusItems}</ul>

        <h2>4. AI Agent Mission Queue</h2>
        <table>
          <thead>
            <tr>
              <th>Rank</th>
              <th>Mission Group</th>
              <th>Type</th>
              <th>Airport</th>
              <th>Severity</th>
              <th>Score</th>
              <th>Cases</th>
              <th>Recommended Human Action</th>
            </tr>
          </thead>
          <tbody>${missionRows}</tbody>
        </table>

        <h2>5. Selected Mission Action Package</h2>
        <div class="box">
          <p><strong>Mission:</strong> ${selectedMission?.missionTitle || 'N/A'}</p>
          <p><strong>Type:</strong> ${selectedMission?.missionType || 'N/A'}</p>
          <p><strong>Airport:</strong> ${selectedMission?.airport || 'N/A'}</p>
          <p><strong>Severity:</strong> ${selectedMission?.severity || 'N/A'}</p>
          <p><strong>Mission Score:</strong> ${selectedMission?.missionScore ?? 'N/A'}</p>
          <p><strong>Case Count:</strong> ${selectedMission?.caseCount ?? 'N/A'}</p>
          <p><strong>Why Important:</strong> ${selectedMission?.whyImportant || 'N/A'}</p>
          <p><strong>Recommended Human Action:</strong> ${selectedMission?.recommendedHumanAction || 'N/A'}</p>
        </div>

        <h2>6. ULD Cases Inside Selected Mission</h2>
        <table>
          <thead>
            <tr>
              <th>ULD ID</th>
              <th>Record</th>
              <th>Status</th>
              <th>Flight</th>
              <th>Route</th>
              <th>Current Airport</th>
              <th>Risk Score</th>
              <th>Priority</th>
              <th>Human Action</th>
            </tr>
          </thead>
          <tbody>${selectedCasesRows}</tbody>
        </table>

        <h2>7. Selected ULD Evidence</h2>
        <ul>${caseReasons}</ul>

        <h2>8. AI Agent Investigation Summary</h2>
        <p>${agentReport?.caseSummary || 'No AI Agent investigation generated yet.'}</p>

        <h2>9. AI Agent Risk Reasons</h2>
        <ul>${reportReasons}</ul>

        <h2>10. Recommended Human Actions</h2>
        <ul>${reportActions}</ul>

        <h2>11. Final Human Action</h2>
        <p><strong>${agentReport?.finalHumanAction || selectedCase?.recommendedHumanAction || selectedMission?.recommendedHumanAction || 'Operator Review'}</strong></p>
      </body>
    </html>
  `
}

function downloadMissionReport({ missionData, selectedMission, selectedCase, agentReport }) {
  if (!missionData || !selectedMission) {
    throw new Error('Run the AI mission scan and select one mission before exporting the report.')
  }

  const html = buildMissionReportHtml({
    missionData,
    selectedMission,
    selectedCase,
    agentReport,
  })

  const blob = new Blob(['\ufeff', html], {
    type: 'application/msword;charset=utf-8',
  })

  const url = URL.createObjectURL(blob)
  const safeMissionName = String(selectedMission?.missionTitle || 'Mission')
    .replace(/[^a-z0-9]+/gi, '_')
    .replace(/^_+|_+$/g, '')

  const fileName = `AI_Agent_Manager_Mission_Report_${safeMissionName}.doc`

  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.style.display = 'none'

  document.body.appendChild(link)
  link.click()

  setTimeout(() => {
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }, 100)
}

function AIAgentPage() {
  const [missionData, setMissionData] = useState(null)
  const [missionQueue, setMissionQueue] = useState([])
  const [selectedMission, setSelectedMission] = useState(null)
  const [selectedCase, setSelectedCase] = useState(null)
  const [agentReport, setAgentReport] = useState(null)

  const [loading, setLoading] = useState(false)
  const [investigationLoading, setInvestigationLoading] = useState(false)
  const [error, setError] = useState('')
  const [investigationError, setInvestigationError] = useState('')
  const [exportMessage, setExportMessage] = useState('')

  const [managerEmail, setManagerEmail] = useState('')
  const [approvedBy, setApprovedBy] = useState('Syed Meraj Ahmad')
  const [emailSending, setEmailSending] = useState(false)
  const [emailStatus, setEmailStatus] = useState(null)

  function clearDeliveryStatus() {
    setEmailStatus(null)
  }

  async function runMissionScan() {
    try {
      setLoading(true)
      setError('')
      setInvestigationError('')
      setExportMessage('')
      setAgentReport(null)
      clearDeliveryStatus()

      await loadDataset()

      const result = await getAiAgentMissionQueue(20, 1000)

      if (!result?.success || !Array.isArray(result?.missionQueue)) {
        throw new Error(result?.message || 'AI Agent mission queue did not return valid data.')
      }

      setMissionData(result)
      setMissionQueue(result.missionQueue)

      if (result.missionQueue.length > 0) {
        const firstMission = result.missionQueue[0]
        setSelectedMission(firstMission)
        setSelectedCase(firstMission.cases?.[0] || null)
      }
    } catch (err) {
      console.error(err)
      setError(
        err?.response?.data?.message ||
          err?.message ||
          'Could not run AI Agent mission scan.'
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    runMissionScan()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    setAgentReport(null)
    setInvestigationError('')
    setExportMessage('')
    clearDeliveryStatus()

    if (selectedMission?.cases?.length > 0) {
      setSelectedCase(selectedMission.cases[0])
    } else {
      setSelectedCase(null)
    }
  }, [selectedMission?.missionKey])

  useEffect(() => {
    setAgentReport(null)
    setInvestigationError('')
    setExportMessage('')
    clearDeliveryStatus()
  }, [selectedCase?.id, selectedCase?.recordId])

  async function generateSelectedInvestigation() {
    if (!selectedCase?.raw) return

    try {
      setInvestigationLoading(true)
      setInvestigationError('')
      setExportMessage('')
      setAgentReport(null)
      clearDeliveryStatus()

      const result = await investigateUldWithAiAgent(selectedCase.raw)

      if (!result?.success || !result?.report) {
        throw new Error(result?.message || 'AI Agent investigation did not return a valid report.')
      }

      setAgentReport(result.report)
    } catch (err) {
      console.error(err)
      setInvestigationError(
        err?.response?.data?.message ||
          err?.message ||
          'Could not generate selected ULD investigation.'
      )
    } finally {
      setInvestigationLoading(false)
    }
  }

  async function handleSendEmailReport() {
    if (!agentReport) {
      setEmailStatus({
        type: 'error',
        message: 'Generate the selected ULD investigation before sending email.',
      })
      return
    }

    if (!selectedCase) {
      setEmailStatus({
        type: 'error',
        message: 'Select one ULD case before sending email.',
      })
      return
    }

    const trimmedEmail = managerEmail.trim()

    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setEmailStatus({
        type: 'error',
        message: 'Enter a valid manager email address.',
      })
      return
    }

    try {
      setEmailSending(true)
      setEmailStatus(null)

      const result = await sendAiAgentReportEmail({
        to: trimmedEmail,
        approvedBy: approvedBy.trim() || 'Manager',
        uld: selectedCase.raw,
        id: selectedCase.id,
        recordId: selectedCase.recordId,
      })

      if (!result?.success) {
        throw new Error(result?.message || 'Email delivery failed.')
      }

      setEmailStatus({
        type: 'success',
        message: result.message || 'AI Agent report email sent successfully.',
        logEntry: result.logEntry,
      })
    } catch (err) {
      console.error(err)
      setEmailStatus({
        type: 'error',
        message:
          err?.response?.data?.message ||
          err?.message ||
          'Could not send AI Agent report email.',
      })
    } finally {
      setEmailSending(false)
    }
  }

  function handleExportMissionReport() {
    try {
      setExportMessage('')

      downloadMissionReport({
        missionData,
        selectedMission,
        selectedCase,
        agentReport,
      })

      setExportMessage(
        `Mission report exported for ${selectedMission?.missionTitle || 'selected mission'}. Check your Downloads folder.`
      )
    } catch (err) {
      console.error(err)
      setExportMessage(err?.message || 'Could not export mission report.')
    }
  }

  const missionSummary = missionData?.missionSummary || {}

  const selectedCases = useMemo(() => {
    if (!selectedMission?.cases) return []
    return selectedMission.cases
  }, [selectedMission])

  return (
    <div className="w-full max-w-none space-y-5 overflow-x-hidden">
      <section className="rounded-3xl border border-cyan-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <div className="flex items-center gap-3 text-cyan-800">
              <div className="rounded-2xl bg-cyan-50 p-3 ring-1 ring-cyan-200">
                <Bot size={25} />
              </div>

              <div>
                <p className="text-xs font-bold uppercase tracking-[0.25em] text-cyan-700">
                  AI Agent Control Tower
                </p>
                <h1 className="mt-1 text-3xl font-bold text-slate-900">
                  ULD Operations Mission Planner
                </h1>
              </div>
            </div>

            <p className="mt-4 max-w-4xl text-sm leading-6 text-slate-600">
              AI-assisted mission planner for ULD recovery, visibility verification,
              route review, and human-approved operational action.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={runMissionScan}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-700 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-cyan-800 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              {loading ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  Scanning...
                </>
              ) : (
                <>
                  <RefreshCcw size={16} />
                  Run Mission Scan
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleExportMissionReport}
              disabled={!missionData || !selectedMission}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 shadow-sm transition hover:border-cyan-300 hover:bg-cyan-50 hover:text-cyan-700 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
            >
              <Download size={16} />
              Export Mission Report
            </button>
          </div>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {exportMessage && (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-semibold text-emerald-700">
            {exportMessage}
          </div>
        )}
      </section>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatusCard
          title="Active Cases"
          value={missionSummary.activeExceptionCases ?? '—'}
          subtitle={`Full dataset: ${missionSummary.scannedDatasetSize ?? '—'} ULD records`}
          icon={Database}
          tone="cyan"
        />

        <StatusCard
          title="Mission Groups"
          value={missionSummary.totalMissions ?? '—'}
          subtitle="Grouped recovery/review tasks"
          icon={ClipboardCheck}
          tone="violet"
        />

        <StatusCard
          title="Urgent Mission Groups"
          value={missionSummary.urgentMissions ?? '—'}
          subtitle="Immediate manager attention"
          icon={ShieldAlert}
          tone="red"
        />

        <StatusCard
          title="Human Approval"
          value={missionSummary.humanApprovalPending ?? '—'}
          subtitle="AI prepares; human approves"
          icon={UserCheck}
          tone="emerald"
        />
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-slate-900">
              <FileText size={17} />
              <h2 className="text-base font-bold">Manager Mission Brief</h2>
            </div>

            <p className="mt-2 max-w-4xl text-sm leading-6 text-slate-500">
              AI Agent grouped active ULD exception cases into operational missions and prepared
              human-approved action packages.
            </p>
          </div>

          <div className="shrink-0 rounded-xl border border-cyan-200 bg-cyan-50 px-4 py-2 text-xs font-semibold text-cyan-800">
            Human approval required
          </div>
        </div>
      </section>

      <section className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(360px,0.75fr)]">
        <div className="h-fit overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900">AI Agent Mission Queue</h2>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                Grouped recovery and review tasks generated by the AI Agent.
              </p>
            </div>

            <span className="rounded-full border border-cyan-200 bg-cyan-50 px-3 py-1 text-xs font-bold text-cyan-700">
              {missionQueue.length} mission groups
            </span>
          </div>

          <div className="max-h-[430px] overflow-auto">
            <table className="w-full min-w-[900px] border-collapse text-left text-sm">
              <thead className="sticky top-0 z-10 bg-slate-50 text-xs uppercase tracking-[0.14em] text-slate-500">
                <tr>
                  <th className="px-4 py-3">Rank</th>
                  <th className="px-4 py-3">Mission Group</th>
                  <th className="px-4 py-3">Airport</th>
                  <th className="px-4 py-3">Severity</th>
                  <th className="px-4 py-3">Score</th>
                  <th className="px-4 py-3">Cases</th>
                  <th className="px-4 py-3">Action</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-200">
                {missionQueue.map((mission) => {
                  const isSelected = selectedMission?.missionKey === mission.missionKey

                  return (
                    <tr
                      key={mission.missionKey}
                      onClick={() => setSelectedMission(mission)}
                      className={`cursor-pointer transition hover:bg-slate-50 ${
                        isSelected ? 'bg-cyan-50' : 'bg-white'
                      }`}
                    >
                      <td className="px-4 py-4 font-bold text-slate-900">#{mission.rank}</td>

                      <td className="px-4 py-4">
                        <p className="font-bold text-slate-900">{mission.missionTitle}</p>
                        <p className="mt-1 text-xs text-slate-500">{mission.missionType}</p>
                      </td>

                      <td className="px-4 py-4 text-slate-700">{mission.airport}</td>

                      <td className="px-4 py-4">
                        <SeverityBadge severity={mission.severity} />
                      </td>

                      <td className="px-4 py-4">
                        <ScoreBadge score={mission.missionScore} />
                      </td>

                      <td className="px-4 py-4 text-slate-700">{mission.caseCount}</td>

                      <td className="px-4 py-4 text-xs leading-5 text-slate-700">
                        {mission.recommendedHumanAction}
                      </td>
                    </tr>
                  )
                })}

                {!loading && missionQueue.length === 0 && (
                  <tr>
                    <td colSpan="7" className="px-5 py-12 text-center text-slate-500">
                      No mission groups available. Run the mission scan again.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="h-fit max-h-[430px] overflow-auto rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-2 text-slate-900">
            <ClipboardCheck size={18} />
            <h2 className="text-lg font-bold">Mission Action Package</h2>
          </div>

          {!selectedMission && (
            <p className="mt-4 text-sm leading-6 text-slate-500">
              Select a mission group from the mission queue.
            </p>
          )}

          {selectedMission && (
            <div className="mt-4 space-y-3">
              <div className="rounded-xl border border-cyan-200 bg-cyan-50 p-3">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-cyan-700">
                  Selected Mission Group
                </p>
                <h3 className="mt-2 text-lg font-bold text-slate-900">
                  {selectedMission.missionTitle}
                </h3>
                <p className="mt-1 text-xs text-slate-600">
                  {selectedMission.missionType} | {selectedMission.airport}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-red-700">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em]">
                    Score
                  </p>
                  <p className="mt-2 text-xl font-bold">{selectedMission.missionScore}</p>
                </div>

                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-700">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em]">
                    Severity
                  </p>
                  <p className="mt-2 text-xs font-bold">{selectedMission.severity}</p>
                </div>

                <div className="rounded-xl border border-violet-200 bg-violet-50 p-3 text-violet-700">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em]">
                    Cases
                  </p>
                  <p className="mt-2 text-xl font-bold">{selectedMission.caseCount}</p>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="text-sm font-bold text-slate-900">Mission Reason</p>
                <p className="mt-2 text-xs leading-5 text-slate-600">
                  {selectedMission.whyImportant}
                </p>
              </div>

              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-emerald-700">
                <p className="text-sm font-bold">Human Action</p>
                <p className="mt-2 text-xs leading-5">
                  {selectedMission.recommendedHumanAction}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-3">
                <div>
                  <p className="text-sm font-bold text-slate-900">Top ULDs</p>
                  <p className="mt-1 text-xs leading-5 text-slate-500">
                    Highest-priority ULD cases ranked by AI Agent risk score.
                  </p>
                </div>

                <div className="mt-3 space-y-2">
                  {selectedCases.slice(0, 5).map((item) => (
                    <button
                      key={`${item.id}-${item.recordId}`}
                      type="button"
                      onClick={() => setSelectedCase(item)}
                      className={`w-full rounded-xl border px-3 py-2 text-left transition ${
                        selectedCase?.id === item.id && selectedCase?.recordId === item.recordId
                          ? 'border-cyan-300 bg-cyan-50'
                          : 'border-slate-200 bg-slate-50 hover:border-cyan-200 hover:bg-cyan-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-xs font-bold text-slate-900">{item.id}</span>
                        <ScoreBadge score={item.riskScore} label="Risk" />
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        {item.flightNumber || 'N/A'} | {item.originAirport || 'N/A'} →{' '}
                        {item.destinationAirport || 'N/A'}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={generateSelectedInvestigation}
                disabled={!selectedCase || investigationLoading}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-700 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-cyan-800 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                {investigationLoading ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Sparkles size={16} />
                    Generate ULD Investigation
                  </>
                )}
              </button>

              {investigationError && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  {investigationError}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      <section className="grid items-start gap-5 xl:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)]">
        <div className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-slate-900">
            <Plane size={18} />
            <h2 className="text-lg font-bold">Selected ULD Case</h2>
          </div>

          {!selectedCase && (
            <p className="mt-4 text-sm leading-6 text-slate-500">
              Select a ULD from the mission action package.
            </p>
          )}

          {selectedCase && (
            <div className="mt-4 space-y-3">
              <div className="rounded-xl border border-cyan-200 bg-cyan-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-cyan-700">
                  ULD Case
                </p>
                <h3 className="mt-2 text-2xl font-bold text-slate-900">{selectedCase.id}</h3>
                <p className="mt-1 text-sm text-slate-500">{selectedCase.recordId}</p>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-xs text-slate-500">Flight / Route</p>
                  <p className="mt-1 text-sm font-bold text-slate-900">
                    {selectedCase.flightNumber || 'N/A'}
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    {selectedCase.originAirport || 'N/A'} →{' '}
                    {selectedCase.destinationAirport || 'N/A'}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-xs text-slate-500">Current Airport</p>
                  <p className="mt-1 text-sm font-bold text-slate-900">
                    {selectedCase.currentAirport || 'N/A'} -{' '}
                    {selectedCase.currentCity || 'Unknown'}
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    Layer: {selectedCase.technologyLayer || 'N/A'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-red-700">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em]">
                    Risk
                  </p>
                  <p className="mt-2 text-2xl font-bold">{selectedCase.riskScore}</p>
                </div>

                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-700">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em]">
                    Priority
                  </p>
                  <p className="mt-2 text-xs font-bold">{selectedCase.priority}</p>
                </div>

                <div className="rounded-xl border border-violet-200 bg-violet-50 p-3 text-violet-700">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em]">
                    Action
                  </p>
                  <p className="mt-2 text-xs font-bold leading-5">
                    {selectedCase.recommendedHumanAction}
                  </p>
                </div>
              </div>

              <InfoList title="Risk Evidence" items={selectedCase.keyReasons} tone="red" limit={5} />
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-slate-900">
            <Bot size={18} />
            <h2 className="text-lg font-bold">Agent Investigation Output</h2>
          </div>

          {!agentReport && !investigationLoading && (
            <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-5">
              <p className="text-sm font-semibold text-slate-900">
                No selected ULD investigation generated yet.
              </p>
              <p className="mt-2 text-sm leading-6 text-slate-500">
                Select one ULD case from the mission package and generate the investigation.
              </p>
            </div>
          )}

          {agentReport && (
            <div className="mt-5 space-y-4">
              <div className="grid gap-3 md:grid-cols-3">
                <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-700">
                  <p className="text-xs font-semibold uppercase tracking-[0.16em]">Priority</p>
                  <p className="mt-2 text-xl font-bold">{agentReport.priority}</p>
                </div>

                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-700">
                  <p className="text-xs font-semibold uppercase tracking-[0.16em]">
                    Confidence
                  </p>
                  <p className="mt-2 text-xl font-bold">{agentReport.confidence}</p>
                </div>

                <div className="rounded-xl border border-violet-200 bg-violet-50 p-4 text-violet-700">
                  <p className="text-xs font-semibold uppercase tracking-[0.16em]">
                    Human Action
                  </p>
                  <p className="mt-2 text-sm font-bold leading-5">
                    {agentReport.finalHumanAction}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-sm font-bold text-slate-900">Case Summary</p>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  {agentReport.caseSummary}
                </p>
              </div>

              <div className="grid gap-4 xl:grid-cols-2">
                <InfoList title="Agent Checked" items={agentReport.checkedItems} tone="cyan" />
                <InfoList title="Risk Reasons" items={agentReport.riskReasons} tone="red" />
                <InfoList
                  title="Operational Context"
                  items={agentReport.operationalContext}
                  tone="slate"
                />
                <InfoList
                  title="Recommended Actions"
                  items={agentReport.recommendedActions}
                  tone="emerald"
                />
              </div>

              <div className="rounded-xl border border-cyan-200 bg-cyan-50 p-4 text-cyan-700">
                <p className="text-xs font-semibold uppercase tracking-[0.16em]">
                  Manager Action Package
                </p>
                <p className="mt-2 text-sm leading-6">
                  Manager assigns this mission case to the responsible station operator or
                  equipment controller. The human operator verifies the evidence and takes final
                  recovery, route verification, connectivity review, or escalation action.
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-start gap-3">
                  <div className="rounded-xl bg-cyan-50 p-2 text-cyan-700 ring-1 ring-cyan-200">
                    <Mail size={18} />
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-slate-900">Manager Report Delivery</p>
                    <p className="mt-1 text-xs leading-5 text-slate-500">
                      After human review, the AI Agent sends the selected ULD investigation report by email.
                    </p>
                  </div>
                </div>

                <div className="mt-4 grid gap-3 md:grid-cols-[1fr_0.72fr]">
                  <div>
                    <label className="text-xs font-bold uppercase tracking-[0.12em] text-slate-500">
                      Manager Email
                    </label>
                    <input
                      type="email"
                      value={managerEmail}
                      onChange={(event) => {
                        setManagerEmail(event.target.value)
                        clearDeliveryStatus()
                      }}
                      placeholder="manager@example.com"
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold text-slate-700 outline-none transition focus:border-cyan-300 focus:bg-white"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold uppercase tracking-[0.12em] text-slate-500">
                      Approved By
                    </label>
                    <input
                      type="text"
                      value={approvedBy}
                      onChange={(event) => {
                        setApprovedBy(event.target.value)
                        clearDeliveryStatus()
                      }}
                      placeholder="Manager name"
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold text-slate-700 outline-none transition focus:border-cyan-300 focus:bg-white"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleSendEmailReport}
                  disabled={emailSending || !agentReport || !selectedCase}
                  className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-700 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-cyan-800 disabled:cursor-not-allowed disabled:bg-slate-300"
                >
                  {emailSending ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      Sending Email...
                    </>
                  ) : (
                    <>
                      <Send size={16} />
                      Approve & Send Email
                    </>
                  )}
                </button>

                <p className="mt-3 text-xs leading-5 text-slate-500">
                  Safety note: the report is sent only after human approval. This prototype uses a dedicated demo sender email account and synthetic ULD data.
                </p>

                {emailStatus && (
                  <div
                    className={`mt-4 rounded-xl border p-3 text-sm ${
                      emailStatus.type === 'success'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-red-200 bg-red-50 text-red-700'
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      {emailStatus.type === 'success' ? (
                        <CheckCircle2 size={17} className="mt-0.5 shrink-0" />
                      ) : (
                        <AlertCircle size={17} className="mt-0.5 shrink-0" />
                      )}

                      <div>
                        <p className="font-bold">
                          {emailStatus.type === 'success' ? 'Email Sent' : 'Email Delivery Issue'}
                        </p>
                        <p className="mt-1 leading-5">{emailStatus.message}</p>

                        {emailStatus.logEntry && (
                          <div className="mt-2 rounded-lg bg-white/70 px-3 py-2 text-xs leading-5">
                            <p>
                              <strong>ULD:</strong> {emailStatus.logEntry.uldId}
                            </p>
                            <p>
                              <strong>Recipient:</strong> {emailStatus.logEntry.recipient}
                            </p>
                            <p>
                              <strong>Sent At:</strong> {emailStatus.logEntry.sentAt}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  )
}

export default AIAgentPage