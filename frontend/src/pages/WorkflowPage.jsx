import {
  AlertTriangle,
  Brain,
  CheckCircle2,
  Cloud,
  Database,
  Radio,
  Satellite,
  ServerCog,
  ShieldCheck,
  Wifi,
} from 'lucide-react'

const workflowSteps = [
  {
    number: '01',
    title: 'RFID Gate Scan',
    subtitle: 'ULD enters or exits airport handling point',
    description:
      'RFID scan provides the first structured visibility event at gates, loading points, and handover checkpoints.',
    icon: Radio,
    tone: 'cyan',
  },
  {
    number: '02',
    title: 'BLE Indoor Tracking',
    subtitle: 'Warehouse and indoor visibility',
    description:
      'BLE anchors support indoor tracking where satellite-style positioning is not suitable, such as warehouses and cargo terminals.',
    icon: Wifi,
    tone: 'violet',
  },
  {
    number: '03',
    title: 'NB-IoT Outdoor Tracking',
    subtitle: 'Apron, truck, and outdoor movement',
    description:
      'NB-IoT provides wide-area connectivity for ULD movement across outdoor zones, transit areas, and airport operations.',
    icon: ServerCog,
    tone: 'emerald',
  },
  {
    number: '04',
    title: 'Iridium Satellite Fallback',
    subtitle: 'Fallback for remote or no-network zones',
    description:
      'When terrestrial connectivity is unavailable, Iridium fallback supports recovery visibility for critical ULD tracking scenarios.',
    icon: Satellite,
    tone: 'amber',
  },
  {
    number: '05',
    title: 'Cloud Data Processing',
    subtitle: 'Centralized event processing',
    description:
      'Tracking events are normalized, cleaned, and prepared for decision logic, dashboard display, and operational monitoring.',
    icon: Cloud,
    tone: 'cyan',
  },
  {
    number: '06',
    title: 'AI / Rule Engine',
    subtitle: 'Explainable decision layer',
    description:
      'The rule engine evaluates battery, dwell time, signal gap, route deviation, shock events, temperature, and NB-IoT failure signals.',
    icon: Brain,
    tone: 'red',
  },
  {
    number: '07',
    title: 'ONE Record Sync',
    subtitle: 'Standardized logistics data exchange',
    description:
      'Processed ULD visibility records are prepared for ONE Record-style integration and aviation logistics interoperability.',
    icon: Database,
    tone: 'emerald',
  },
  {
    number: '08',
    title: 'Operational Dashboard',
    subtitle: 'Map, alerts, and analytics',
    description:
      'Operators monitor ULD positions, risk alerts, technology layers, route context, and analytics through a professional dashboard.',
    icon: CheckCircle2,
    tone: 'cyan',
  },
]

const ruleCards = [
  {
    title: 'Critical Alert Rules',
    description:
      'Critical alerts are generated when official operational thresholds are crossed, such as long signal gaps, excessive dwell time, abnormal temperature, low battery, route deviation, shock events, or repeated NB-IoT failures.',
    icon: AlertTriangle,
    tone: 'red',
  },
  {
    title: 'Early Warning Logic',
    description:
      'Early warning signals identify ULDs approaching risk before they become critical, supporting proactive intervention.',
    icon: ShieldCheck,
    tone: 'amber',
  },
  {
    title: 'Location Mapping Logic',
    description:
      'Map coordinates are derived from airport-code mapping. The dashboard does not present continuous trajectory tracking.',
    icon: Radio,
    tone: 'cyan',
  },
]

function getToneClasses(tone) {
  const tones = {
    cyan: {
      icon: 'bg-cyan-500/10 text-cyan-300 ring-cyan-400/20',
      badge: 'border-cyan-400/20 bg-cyan-500/10 text-cyan-200',
      border: 'border-cyan-400/20',
    },
    emerald: {
      icon: 'bg-emerald-500/10 text-emerald-300 ring-emerald-400/20',
      badge: 'border-emerald-400/20 bg-emerald-500/10 text-emerald-200',
      border: 'border-emerald-400/20',
    },
    amber: {
      icon: 'bg-amber-500/10 text-amber-300 ring-amber-400/20',
      badge: 'border-amber-400/20 bg-amber-500/10 text-amber-200',
      border: 'border-amber-400/20',
    },
    red: {
      icon: 'bg-red-500/10 text-red-300 ring-red-400/20',
      badge: 'border-red-400/20 bg-red-500/10 text-red-200',
      border: 'border-red-400/20',
    },
    violet: {
      icon: 'bg-violet-500/10 text-violet-300 ring-violet-400/20',
      badge: 'border-violet-400/20 bg-violet-500/10 text-violet-200',
      border: 'border-violet-400/20',
    },
  }

  return tones[tone] || tones.cyan
}

function WorkflowStepCard({ step, isLast }) {
  const Icon = step.icon
  const tone = getToneClasses(step.tone)

  return (
    <div className="relative">
      {!isLast && (
        <div className="absolute left-8 top-20 hidden h-full w-px bg-slate-800 lg:block" />
      )}

      <div className={`relative rounded-2xl border bg-slate-900/70 p-5 shadow-xl shadow-black/20 ${tone.border}`}>
        <div className="flex gap-4">
          <div className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl ring-1 ${tone.icon}`}>
            <Icon size={28} />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.25em] text-slate-500">
                  Step {step.number}
                </p>
                <h2 className="mt-1 text-xl font-bold text-slate-50">{step.title}</h2>
              </div>

              <span className={`w-fit rounded-full border px-3 py-1 text-xs font-semibold ${tone.badge}`}>
                {step.subtitle}
              </span>
            </div>

            <p className="mt-4 text-sm leading-6 text-slate-400">{step.description}</p>
          </div>
        </div>
      </div>
    </div>
  )
}

function RuleCard({ item }) {
  const Icon = item.icon
  const tone = getToneClasses(item.tone)

  return (
    <div className={`rounded-2xl border bg-slate-900/70 p-5 shadow-xl shadow-black/20 ${tone.border}`}>
      <div className="flex items-start gap-4">
        <div className={`rounded-2xl p-3 ring-1 ${tone.icon}`}>
          <Icon size={22} />
        </div>

        <div>
          <h3 className="text-base font-bold text-slate-50">{item.title}</h3>
          <p className="mt-2 text-sm leading-6 text-slate-400">{item.description}</p>
        </div>
      </div>
    </div>
  )
}

function WorkflowPage() {
  return (
    <div className="space-y-6">
      <section>
        <div>
          <h1 className="text-2xl font-bold text-slate-50">System Workflow</h1>
          <p className="mt-2 max-w-4xl text-sm leading-6 text-slate-400">
            End-to-end visibility flow for the hybrid IoT and AI-driven ULD tracking platform.
          </p>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 shadow-xl shadow-black/20">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl border border-cyan-400/20 bg-cyan-500/10 p-4">
            <p className="text-xs uppercase tracking-[0.22em] text-cyan-300">Input Layer</p>
            <p className="mt-2 text-sm font-semibold text-slate-100">
              RFID, BLE, NB-IoT, Iridium
            </p>
          </div>

          <div className="rounded-xl border border-violet-400/20 bg-violet-500/10 p-4">
            <p className="text-xs uppercase tracking-[0.22em] text-violet-300">Processing Layer</p>
            <p className="mt-2 text-sm font-semibold text-slate-100">
              Cloud Event Processing
            </p>
          </div>

          <div className="rounded-xl border border-red-400/20 bg-red-500/10 p-4">
            <p className="text-xs uppercase tracking-[0.22em] text-red-300">Decision Layer</p>
            <p className="mt-2 text-sm font-semibold text-slate-100">
              AI / Rule Engine
            </p>
          </div>

          <div className="rounded-xl border border-emerald-400/20 bg-emerald-500/10 p-4">
            <p className="text-xs uppercase tracking-[0.22em] text-emerald-300">Output Layer</p>
            <p className="mt-2 text-sm font-semibold text-slate-100">
              ONE Record + Dashboard
            </p>
          </div>
        </div>
      </section>

      <section className="grid gap-5">
        {workflowSteps.map((step, index) => (
          <WorkflowStepCard
            key={step.number}
            step={step}
            isLast={index === workflowSteps.length - 1}
          />
        ))}
      </section>

      <section>
        <h2 className="mb-4 text-lg font-bold text-slate-50">Decision and Location Logic</h2>

        <div className="grid gap-4 xl:grid-cols-3">
          {ruleCards.map((item) => (
            <RuleCard key={item.title} item={item} />
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 shadow-xl shadow-black/20">
        <h2 className="text-lg font-bold text-slate-50">Workflow Summary</h2>
        <p className="mt-3 text-sm leading-6 text-slate-400">
          The platform combines layered IoT visibility with an explainable decision engine. RFID
          supports checkpoint visibility, BLE supports indoor visibility, NB-IoT supports outdoor
          and apron visibility, and Iridium provides fallback visibility when terrestrial networks
          are unavailable. Processed events are evaluated by the rule engine and then displayed
          through map, alerts, and analytics pages.
        </p>
      </section>
    </div>
  )
}

export default WorkflowPage