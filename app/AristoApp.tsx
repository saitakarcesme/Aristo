"use client";

import {
  Archive,
  BarChart3,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Cpu,
  Download,
  FileOutput,
  FileText,
  History,
  LayoutDashboard,
  Loader2,
  Menu,
  MoreHorizontal,
  Paperclip,
  PanelLeftClose,
  PanelLeftOpen,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Sparkles,
  Square,
  Trash2,
  Wifi,
  WifiOff,
  X,
  Zap,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent, KeyboardEvent } from "react";

type View = "research" | "archive" | "dashboard";
type ResearchStatus =
  | "running"
  | "paused"
  | "completed"
  | "failed"
  | "cancelled";
type OutputFormat = "PDF" | "MD" | "TXT" | "DOCX" | "XLSX" | "PPTX";
type LogState = "done" | "active" | "pending" | "error";

type ResearchLog = {
  id: string;
  time: string;
  title: string;
  detail: string;
  state: LogState;
};

type ResearchRecord = {
  id: string;
  title: string;
  query: string;
  status: ResearchStatus;
  model: string;
  duration: string;
  output: OutputFormat;
  progress: number;
  elapsedSeconds: number;
  updatedAt: number;
  createdAt: number;
  startedAt?: number;
  deadline?: number | null;
  remainingMs?: number | null;
  passesCompleted?: number;
  attachments?: Attachment[];
  inputTokens: number;
  outputTokens: number;
  result?: string;
  error?: string;
  logs: ResearchLog[];
};

type LocalModel = {
  name: string;
  size?: number;
  details?: {
    parameter_size?: string;
    quantization_level?: string;
  };
};

type Attachment = {
  name: string;
  size: number;
  content?: string;
};

type HardwareMetrics = {
  available: boolean;
  source: string;
  kind: string;
  name: string;
  usage: number;
  memoryUsedMB: number;
  memoryTotalMB: number;
  temperature: number | null;
};

const DURATION_OPTIONS = [
  "Instant",
  "10 min",
  "1 hour",
  "2 hours",
  "6 hours",
  "10 hours",
  "24 hours",
  "Continuous",
] as const;

const OUTPUT_OPTIONS: OutputFormat[] = [
  "PDF",
  "MD",
  "TXT",
  "DOCX",
  "XLSX",
  "PPTX",
];

const DURATION_MS: Record<string, number | null> = {
  Instant: 0,
  "10 min": 10 * 60 * 1000,
  "1 hour": 60 * 60 * 1000,
  "2 hours": 2 * 60 * 60 * 1000,
  "6 hours": 6 * 60 * 60 * 1000,
  "10 hours": 10 * 60 * 60 * 1000,
  "24 hours": 24 * 60 * 60 * 1000,
  Continuous: null,
};

const RESEARCH_STAGES = [
  {
    title: "Framing the research question",
    detail:
      "Aristo is separating the central claim from the assumptions and defining what a useful answer must resolve.",
  },
  {
    title: "Building an evidence map",
    detail:
      "The local model is organizing supporting evidence, counterarguments, uncertainties, and the claims that need fresh verification.",
  },
  {
    title: "Comparing perspectives",
    detail:
      "Competing interpretations are being weighed so the final brief does not collapse a contested topic into one confident answer.",
  },
  {
    title: "Synthesizing findings",
    detail:
      "The strongest conclusions are being assembled into a concise narrative with confidence levels and open questions.",
  },
  {
    title: "Preparing the selected output",
    detail:
      "The report structure is being polished for the requested format and checked for clear section hierarchy.",
  },
] as const;

const SAMPLE_RESULT = `# Local AI as research infrastructure

## Executive brief
Local language models are becoming practical research infrastructure rather than merely offline chat tools. Their main advantage is not absolute model quality; it is control over data, repeatability, latency, and the ability to design a research process around private material.

## Key findings
- Local inference is strongest when the workflow is explicit: define the question, gather material, compare claims, and preserve an audit trail.
- Privacy improves because source material can remain on-device, but factual reliability still depends on the quality and recency of the supplied evidence.
- Long-running research needs durable state, checkpoints, and visible progress. A single long prompt is less dependable than a staged process.
- Output format should be chosen at the start because a slide deck, spreadsheet, and narrative report require different synthesis strategies.

## Competing perspectives
One view treats larger cloud models as categorically better for research. Another prioritizes sovereignty and reproducibility. In practice, a hybrid evaluation is more useful: judge the workflow by evidence quality, privacy requirements, total latency, and the cost of correction.

## Evidence and confidence
Confidence is high for the workflow and privacy conclusions, moderate for productivity gains, and context-dependent for cost claims. Hardware utilization, model size, and document volume materially change the economics.

## Open questions
- How should citations be verified when a local model has no live retrieval layer?
- Which tasks benefit from continuous research rather than a bounded session?
- What is the best checkpoint strategy for work that may run for many hours?

## Recommended next steps
Start with a narrow benchmark of five recurring research tasks. Track factual corrections, total tokens, elapsed time, and the number of human interventions. Use those results to decide which stages should remain local and which require a live source connector.`;

const SEED_RESEARCHES: ResearchRecord[] = [
  {
    id: "local-ai-infrastructure",
    title: "Local AI as research infrastructure",
    query:
      "How will local language models change private, long-form research workflows over the next three years?",
    status: "completed",
    model: "qwen3.6-27b-iq3m:latest",
    duration: "1 hour",
    output: "PDF",
    progress: 100,
    elapsedSeconds: 2847,
    updatedAt: Date.now() - 1_080_000,
    createdAt: Date.now() - 1_080_000,
    inputTokens: 18420,
    outputTokens: 9216,
    result: SAMPLE_RESULT,
    logs: [
      {
        id: "s1",
        time: "21:06",
        title: "Question framed",
        detail:
          "The scope was narrowed to privacy, research quality, infrastructure, and workflow design.",
        state: "done",
      },
      {
        id: "s2",
        time: "21:18",
        title: "Evidence map completed",
        detail:
          "Claims were grouped by confidence and separated from questions requiring current external sources.",
        state: "done",
      },
      {
        id: "s3",
        time: "21:41",
        title: "Research brief completed",
        detail:
          "The synthesis was formatted as a six-section report and prepared for PDF export.",
        state: "done",
      },
    ],
  },
  {
    id: "agentic-research-systems",
    title: "Agentic research systems",
    query:
      "Map the design patterns behind reliable agentic research systems.",
    status: "paused",
    model: "qwen3.6-27b-iq3m:latest",
    duration: "2 hours",
    output: "DOCX",
    progress: 62,
    elapsedSeconds: 2714,
    updatedAt: Date.now() - 2_714_000,
    createdAt: Date.now() - 2_714_000,
    inputTokens: 12480,
    outputTokens: 5480,
    logs: [
      {
        id: "a1",
        time: "21:52",
        title: "Scope and constraints mapped",
        detail:
          "The investigation is centered on planning, checkpoints, recovery, provenance, and human review.",
        state: "done",
      },
      {
        id: "a2",
        time: "22:11",
        title: "Comparing orchestration patterns",
        detail:
          "Single-agent loops are being compared with supervisor and specialist-agent structures.",
        state: "pending",
      },
      {
        id: "a3",
        time: "Next",
        title: "Synthesize failure modes",
        detail:
          "The next pass will connect common reliability failures to concrete safeguards.",
        state: "pending",
      },
    ],
  },
  {
    id: "small-model-evaluation",
    title: "Evaluating small local models",
    query:
      "Create a practical evaluation framework for small local language models.",
    status: "completed",
    model: "qwen3.6-27b-iq3m:latest",
    duration: "10 min",
    output: "XLSX",
    progress: 100,
    elapsedSeconds: 603,
    updatedAt: Date.now() - 86_400_000,
    createdAt: Date.now() - 86_400_000,
    inputTokens: 7820,
    outputTokens: 3140,
    result: SAMPLE_RESULT,
    logs: [
      {
        id: "e1",
        time: "Yesterday",
        title: "Evaluation matrix completed",
        detail:
          "Quality, latency, memory, privacy, and correction cost were organized into a reusable scoring sheet.",
        state: "done",
      },
    ],
  },
];

const statusLabel: Record<ResearchStatus, string> = {
  running: "Running",
  paused: "Paused",
  completed: "Completed",
  failed: "Failed",
  cancelled: "Cancelled",
};

function nowLabel() {
  return new Intl.DateTimeFormat("en", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date());
}

function formatElapsed(totalSeconds: number) {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function formatRelativeTime(
  timestamp: number,
  status: ResearchStatus,
  now: number | null,
) {
  if (status === "running") return "Now";
  if (status === "paused") return "Paused";
  if (status === "failed") return "Needs attention";
  if (status === "cancelled") return "Stopped";
  if (now === null) return "Recently";
  const elapsed = Math.max(0, now - timestamp);
  const minutes = Math.floor(elapsed / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

function calculateDayStreak(researches: ResearchRecord[]) {
  const days = new Set(
    researches.map((research) => new Date(research.createdAt).toDateString()),
  );
  let streak = 0;
  const cursor = new Date();
  cursor.setHours(0, 0, 0, 0);
  while (days.has(cursor.toDateString())) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

function formatMemory(megabytes: number) {
  if (!Number.isFinite(megabytes) || megabytes <= 0) return "—";
  if (megabytes >= 1024) return `${(megabytes / 1024).toFixed(1)} GB`;
  return `${Math.round(megabytes)} MB`;
}

function formatTokens(value: number) {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return String(value);
}

function slugify(value: string) {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 52) || "aristo-research"
  );
}

function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function StatusBadge({ status }: { status: ResearchStatus }) {
  return (
    <span className={`status-badge status-${status}`}>
      {status === "running" && <Loader2 size={12} aria-hidden="true" />}
      {status === "completed" && <Check size={12} aria-hidden="true" />}
      {statusLabel[status]}
    </span>
  );
}

function ResearchMarkdown({ content }: { content: string }) {
  return (
    <div className="research-markdown">
      {content.split("\n").map((line, index) => {
        const key = `${index}-${line.slice(0, 18)}`;
        if (line.startsWith("### ")) return <h4 key={key}>{line.slice(4)}</h4>;
        if (line.startsWith("## ")) return <h3 key={key}>{line.slice(3)}</h3>;
        if (line.startsWith("# ")) return <h2 key={key}>{line.slice(2)}</h2>;
        if (line.startsWith("- ")) {
          return (
            <ul className="markdown-list" key={key}>
              <li>{line.slice(2)}</li>
            </ul>
          );
        }
        if (!line.trim()) return <div className="markdown-space" key={key} />;
        return <p key={key}>{line}</p>;
      })}
    </div>
  );
}

function WaveChart({
  points,
  id,
  label,
}: {
  points: number[];
  id: string;
  label: string;
}) {
  const width = 720;
  const height = 220;
  const max = Math.max(...points, 100);
  const coordinates = points.map((point, index) => {
    const x = (index / Math.max(points.length - 1, 1)) * width;
    const y = height - (point / max) * (height - 34) - 16;
    return [x, y] as const;
  });
  const line = coordinates.map(([x, y]) => `${x},${y}`).join(" ");
  const area = `M 0 ${height} L ${coordinates
    .map(([x, y]) => `${x} ${y}`)
    .join(" L ")} L ${width} ${height} Z`;

  return (
    <svg
      className="wave-chart"
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={label}
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id={`${id}-fill`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#a16f35" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#a16f35" stopOpacity="0" />
        </linearGradient>
      </defs>
      <line x1="0" y1="55" x2="720" y2="55" className="chart-gridline" />
      <line x1="0" y1="110" x2="720" y2="110" className="chart-gridline" />
      <line x1="0" y1="165" x2="720" y2="165" className="chart-gridline" />
      <path d={area} fill={`url(#${id}-fill)`} />
      <polyline points={line} className="chart-line" />
      {coordinates.map(([x, y], index) =>
        index === coordinates.length - 1 ? (
          <circle key={index} cx={x} cy={y} r="5" className="chart-point" />
        ) : null,
      )}
    </svg>
  );
}

type ComposerProps = {
  query: string;
  setQuery: (value: string) => void;
  models: LocalModel[];
  model: string;
  setModel: (value: string) => void;
  duration: string;
  setDuration: (value: string) => void;
  output: OutputFormat;
  setOutput: (value: OutputFormat) => void;
  attachments: Attachment[];
  removeAttachment: (name: string) => void;
  onFiles: (event: ChangeEvent<HTMLInputElement>) => void;
  onSubmit: () => void;
  disabled: boolean;
  compact?: boolean;
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
};

function ResearchComposer({
  query,
  setQuery,
  models,
  model,
  setModel,
  duration,
  setDuration,
  output,
  setOutput,
  attachments,
  removeAttachment,
  onFiles,
  onSubmit,
  disabled,
  compact = false,
  textareaRef,
  fileInputRef,
}: ComposerProps) {
  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      onSubmit();
    }
  }

  return (
    <div className={`composer ${compact ? "composer-compact" : ""}`}>
      {attachments.length > 0 && (
        <div className="attachment-row" aria-label="Attached files">
          {attachments.map((attachment) => (
            <span className="attachment-chip" key={attachment.name}>
              <FileText size={13} aria-hidden="true" />
              <span>{attachment.name}</span>
              <button
                type="button"
                onClick={() => removeAttachment(attachment.name)}
                aria-label={`Remove ${attachment.name}`}
              >
                <X size={12} aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      )}
      <textarea
        ref={textareaRef}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={handleKeyDown}
        rows={compact ? 2 : 3}
        placeholder={
          compact
            ? "Ask a new question or continue with another angle…"
            : "What would you like to research?"
        }
        aria-label="Research topic"
      />
      <div className="composer-toolbar">
        <div className="composer-options">
          <label className="select-chip" title="Local Ollama model">
            <Sparkles size={14} aria-hidden="true" />
            <select
              value={model}
              onChange={(event) => setModel(event.target.value)}
              aria-label="Select local model"
            >
              {models.length === 0 ? (
                <option value="">No local model</option>
              ) : (
                models.map((localModel) => (
                  <option value={localModel.name} key={localModel.name}>
                    {localModel.name}
                  </option>
                ))
              )}
            </select>
            <ChevronDown size={12} aria-hidden="true" />
          </label>
          <label className="select-chip" title="Research duration">
            <Clock size={14} aria-hidden="true" />
            <select
              value={duration}
              onChange={(event) => setDuration(event.target.value)}
              aria-label="Select research duration"
            >
              {DURATION_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
            <ChevronDown size={12} aria-hidden="true" />
          </label>
          <label className="select-chip" title="Output format">
            <FileOutput size={14} aria-hidden="true" />
            <select
              value={output}
              onChange={(event) =>
                setOutput(event.target.value as OutputFormat)
              }
              aria-label="Select output format"
            >
              {OUTPUT_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
            <ChevronDown size={12} aria-hidden="true" />
          </label>
        </div>
        <div className="composer-actions">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".txt,.md,.csv,.json,.html,.xml,text/plain,text/markdown,text/csv,application/json,text/html,application/xml,text/xml"
            hidden
            onChange={onFiles}
          />
          <button
            type="button"
            className="icon-button"
            onClick={() => fileInputRef.current?.click()}
            aria-label="Attach context files"
            title="Attach context files"
          >
            <Paperclip size={17} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="send-button"
            onClick={onSubmit}
            disabled={disabled}
            aria-label="Start research"
            title="Start research"
          >
            <Send size={17} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}

type SidebarProps = {
  view: View;
  collapsed: boolean;
  mobileOpen: boolean;
  researches: ResearchRecord[];
  relativeNow: number | null;
  ollamaState: "checking" | "connected" | "offline";
  onCollapse: () => void;
  onCloseMobile: () => void;
  onView: (view: View) => void;
  onNew: () => void;
  onSearch: () => void;
  onOpenResearch: (research: ResearchRecord) => void;
  onDelete: (research: ResearchRecord) => void;
  onRename: (research: ResearchRecord) => void;
  onRefreshModels: () => void;
};

function Sidebar({
  view,
  collapsed,
  mobileOpen,
  researches,
  relativeNow,
  ollamaState,
  onCollapse,
  onCloseMobile,
  onView,
  onNew,
  onSearch,
  onOpenResearch,
  onDelete,
  onRename,
  onRefreshModels,
}: SidebarProps) {
  return (
    <>
      <button
        type="button"
        className={`sidebar-scrim ${mobileOpen ? "is-visible" : ""}`}
        onClick={onCloseMobile}
        aria-label="Close navigation"
      />
      <aside
        id="aristo-sidebar"
        className={`sidebar ${collapsed ? "is-collapsed" : ""} ${
          mobileOpen ? "is-mobile-open" : ""
        }`}
      >
        <div className="brand-row">
          <button type="button" className="brand" onClick={onNew}>
            <span className="brand-mark">A</span>
            <span className="brand-name">Aristo</span>
          </button>
          <div className="brand-actions">
            <button
              type="button"
              className="sidebar-icon-button"
              onClick={onSearch}
              aria-label="Search research"
              title="Search — Ctrl K"
            >
              <Search size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="sidebar-icon-button mobile-close-button"
              onClick={onCloseMobile}
              aria-label="Close sidebar"
            >
              <X size={19} aria-hidden="true" />
            </button>
          </div>
        </div>

        <nav className="primary-nav" aria-label="Primary navigation">
          <button
            type="button"
            className={view === "research" ? "is-active" : ""}
            onClick={onNew}
            title="New Research"
            aria-current={view === "research" ? "page" : undefined}
          >
            <Plus size={18} aria-hidden="true" />
            <span>New Research</span>
          </button>
          <button
            type="button"
            className={view === "archive" ? "is-active" : ""}
            onClick={() => onView("archive")}
            title="Archive"
            aria-current={view === "archive" ? "page" : undefined}
          >
            <Archive size={18} aria-hidden="true" />
            <span>Archive</span>
          </button>
          <button
            type="button"
            className={view === "dashboard" ? "is-active" : ""}
            onClick={() => onView("dashboard")}
            title="Dashboard"
            aria-current={view === "dashboard" ? "page" : undefined}
          >
            <LayoutDashboard size={18} aria-hidden="true" />
            <span>Dashboard</span>
          </button>
        </nav>

        <div className="sidebar-rule" />

        <section className="recent-section" aria-labelledby="recent-title">
          <div className="sidebar-section-title">
            <span id="recent-title">Recent Research</span>
            <History size={13} aria-hidden="true" />
          </div>
          <div className="recent-list">
            {researches.slice(0, 6).map((research) => (
              <div className="recent-item" key={research.id}>
                <button
                  type="button"
                  className="recent-main"
                  onClick={() => onOpenResearch(research)}
                  title={research.title}
                >
                  <span className="recent-status-icon">
                    {research.status === "running" ? (
                      <Loader2 size={14} className="spin" aria-hidden="true" />
                    ) : research.status === "completed" ? (
                      <CheckCircle2 size={14} aria-hidden="true" />
                    ) : (
                      <Clock size={14} aria-hidden="true" />
                    )}
                  </span>
                  <span className="recent-copy">
                    <span>{research.title}</span>
                    <small>
                      {formatRelativeTime(
                        research.updatedAt,
                        research.status,
                        relativeNow,
                      )}
                    </small>
                  </span>
                </button>
                <div className="recent-actions">
                  <button
                    type="button"
                    onClick={() => onRename(research)}
                    aria-label={`Rename ${research.title}`}
                    title="Rename"
                  >
                    <MoreHorizontal size={14} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(research)}
                    aria-label={`Delete ${research.title}`}
                    title="Delete"
                  >
                    <Trash2 size={13} aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        <div className="sidebar-bottom">
          <button
            type="button"
            className={`connection-card connection-${ollamaState}`}
            onClick={onRefreshModels}
            title="Refresh local models"
          >
            <span className="connection-icon">
              {ollamaState === "connected" ? (
                <Wifi size={16} aria-hidden="true" />
              ) : ollamaState === "offline" ? (
                <WifiOff size={16} aria-hidden="true" />
              ) : (
                <Loader2 size={16} className="spin" aria-hidden="true" />
              )}
            </span>
            <span className="connection-copy">
              <strong>
                {ollamaState === "connected"
                  ? "Ollama connected"
                  : ollamaState === "offline"
                    ? "Ollama unavailable"
                    : "Finding Ollama"}
              </strong>
              <small>Local · private</small>
            </span>
            <RefreshCw size={13} className="connection-refresh" aria-hidden="true" />
          </button>
          <button
            type="button"
            className="collapse-button"
            onClick={onCollapse}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? (
              <PanelLeftOpen size={17} aria-hidden="true" />
            ) : (
              <PanelLeftClose size={17} aria-hidden="true" />
            )}
            <span>Collapse</span>
          </button>
        </div>
      </aside>
    </>
  );
}

export default function AristoApp() {
  const [view, setView] = useState<View>("research");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [duration, setDuration] = useState<string>("1 hour");
  const [output, setOutput] = useState<OutputFormat>("PDF");
  const [models, setModels] = useState<LocalModel[]>([]);
  const [model, setModel] = useState("");
  const [ollamaState, setOllamaState] = useState<
    "checking" | "connected" | "offline"
  >("checking");
  const [researches, setResearches] =
    useState<ResearchRecord[]>(SEED_RESEARCHES);
  const [activeResearchId, setActiveResearchId] = useState<string | null>(null);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [archiveQuery, setArchiveQuery] = useState("");
  const [archiveStatus, setArchiveStatus] = useState("all");
  const [toast, setToast] = useState<string | null>(null);
  const [exportingId, setExportingId] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [gpuPoints, setGpuPoints] = useState(Array<number>(24).fill(0));
  const [hardware, setHardware] = useState<HardwareMetrics | null>(null);
  const [relativeNow, setRelativeNow] = useState<number | null>(null);

  const controllersRef = useRef(
    new Map<string, { controller: AbortController; attemptId: string }>(),
  );
  const stageTimersRef = useRef(
    new Map<string, { timer: number; attemptId: string }>(),
  );
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const searchDialogRef = useRef<HTMLElement>(null);
  const searchReturnFocusRef = useRef<HTMLElement | null>(null);
  const [searchIndex, setSearchIndex] = useState(0);

  const activeResearch = useMemo(
    () => researches.find((research) => research.id === activeResearchId) ?? null,
    [activeResearchId, researches],
  );

  const totalTokens = useMemo(
    () =>
      researches.reduce(
        (total, research) =>
          total + research.inputTokens + research.outputTokens,
        0,
      ),
    [researches],
  );

  const filteredArchive = useMemo(() => {
    const normalized = archiveQuery.trim().toLowerCase();
    return researches.filter((research) => {
      const matchesText =
        !normalized ||
        research.title.toLowerCase().includes(normalized) ||
        research.query.toLowerCase().includes(normalized) ||
        research.model.toLowerCase().includes(normalized);
      const matchesStatus =
        archiveStatus === "all" || research.status === archiveStatus;
      return matchesText && matchesStatus;
    });
  }, [archiveQuery, archiveStatus, researches]);

  const globalSearchResults = useMemo(() => {
    const normalized = searchQuery.trim().toLowerCase();
    if (!normalized) return researches;
    return researches.filter(
      (research) =>
        research.title.toLowerCase().includes(normalized) ||
        research.query.toLowerCase().includes(normalized),
    );
  }, [researches, searchQuery]);

  useEffect(() => {
    const updateRelativeClock = () => setRelativeNow(Date.now());
    updateRelativeClock();
    const timer = window.setInterval(updateRelativeClock, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const saved = window.localStorage.getItem("aristo-researches-v1");
        if (saved) {
          const parsed = JSON.parse(saved) as ResearchRecord[];
          if (Array.isArray(parsed)) {
            setResearches(
              parsed.map((research) => ({
                ...research,
                updatedAt:
                  Number(research.updatedAt) ||
                  Number(research.createdAt) ||
                  Date.now(),
                passesCompleted: research.passesCompleted ?? 0,
                attachments: research.attachments ?? [],
              })),
            );
          }
        }
      } catch {
        // Keep the polished starter records if browser storage is unavailable.
      } finally {
        setHydrated(true);
      }
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const timer = window.setTimeout(() => {
      try {
        window.localStorage.setItem(
          "aristo-researches-v1",
          JSON.stringify(researches),
        );
      } catch {
        // A large local archive may exceed browser storage; the active UI stays usable.
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [hydrated, researches]);

  useEffect(() => {
    void refreshModels();
    // Model discovery runs once on mount; the sidebar offers an explicit refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const elapsedTimer = window.setInterval(() => {
      setResearches((current) => {
        if (!current.some((research) => research.status === "running")) {
          return current;
        }
        const now = Date.now();
        return current.map((research) => {
          if (research.status !== "running") return research;
          const elapsedSeconds = research.startedAt
            ? Math.max(0, Math.floor((now - research.startedAt) / 1000))
            : research.elapsedSeconds + 1;
          const totalDuration = DURATION_MS[research.duration];
          const progress =
            typeof totalDuration === "number" && totalDuration > 0
              ? Math.min(
                  96,
                  Math.max(
                    research.progress,
                    Math.floor((elapsedSeconds * 1000 * 100) / totalDuration),
                  ),
                )
              : research.progress;
          return { ...research, elapsedSeconds, progress };
        });
      });
    }, 1000);

    return () => window.clearInterval(elapsedTimer);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function readTelemetry() {
      try {
        const response = await fetch("/api/system-metrics", {
          cache: "no-store",
        });
        if (!response.ok) throw new Error("Telemetry unavailable");
        const metrics = (await response.json()) as HardwareMetrics;
        if (cancelled || !metrics.available) return;
        setHardware(metrics);
        setGpuPoints((current) => [
          ...current.slice(1),
          Math.max(0, Math.min(100, Math.round(metrics.usage))),
        ]);
      } catch {
        if (!cancelled) setHardware(null);
      }
    }

    void readTelemetry();
    const telemetryTimer = window.setInterval(() => {
      void readTelemetry();
    }, 2000);

    return () => {
      cancelled = true;
      window.clearInterval(telemetryTimer);
    };
  }, []);

  useEffect(() => {
    function handleShortcut(event: globalThis.KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const isTyping =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT";

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        openSearch();
        return;
      }

      if (event.key === "Escape") {
        closeSearch();
        setMobileNavOpen(false);
      }

      if (!isTyping && event.key === "/") {
        event.preventDefault();
        textareaRef.current?.focus();
      }
    }

    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  useEffect(() => {
    const controllers = controllersRef.current;
    const stageTimers = stageTimersRef.current;
    return () => {
      controllers.forEach(({ controller }) => controller.abort());
      stageTimers.forEach(({ timer }) => window.clearInterval(timer));
      controllers.clear();
      stageTimers.clear();
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  async function refreshModels() {
    setOllamaState("checking");
    try {
      const response = await fetch("/api/ollama", { cache: "no-store" });
      const data = (await response.json()) as {
        connected?: boolean;
        models?: LocalModel[];
      };
      if (data.connected && data.models && data.models.length > 0) {
        const availableNames = data.models.map((candidate) => candidate.name);
        setModels(data.models);
        setModel((current) =>
          data.models?.some((candidate) => candidate.name === current)
            ? current
            : (data.models?.[0]?.name ?? ""),
        );
        setOllamaState("connected");
        pauseUnrunnableResearches(availableNames);
        setToast(`${data.models.length} local model found`);
      } else {
        setModels([]);
        setModel("");
        setOllamaState("offline");
        pauseUnrunnableResearches([]);
      }
    } catch {
      setModels([]);
      setModel("");
      setOllamaState("offline");
      pauseUnrunnableResearches([]);
    }
  }

  function pauseUnrunnableResearches(availableModelNames: string[]) {
    setResearches((current) => {
      let changed = false;
      const next = current.map((research) => {
        if (
          research.status !== "running" ||
          controllersRef.current.has(research.id) ||
          availableModelNames.includes(research.model)
        ) {
          return research;
        }
        changed = true;
        return {
          ...research,
          status: "paused" as ResearchStatus,
          updatedAt: Date.now(),
          logs: [
            ...research.logs,
            {
              id: `${research.id}-interrupted-${Date.now()}`,
              time: nowLabel(),
              title: "Research waiting for its local model",
              detail:
                "The session was paused safely because its Ollama model is not currently available.",
              state: "pending" as LogState,
            },
          ],
        };
      });
      return changed ? next : current;
    });
  }

  function openSearch() {
    searchReturnFocusRef.current = document.activeElement as HTMLElement | null;
    setSearchIndex(0);
    setSearchOpen(true);
  }

  function closeSearch() {
    setSearchOpen(false);
    window.setTimeout(() => searchReturnFocusRef.current?.focus(), 0);
  }

  function handleSearchKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setSearchIndex((current) =>
        Math.min(globalSearchResults.length - 1, current + 1),
      );
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setSearchIndex((current) => Math.max(0, current - 1));
      return;
    }
    if (event.key === "Enter" && document.activeElement?.tagName === "INPUT") {
      const selected = globalSearchResults[searchIndex];
      if (selected) {
        event.preventDefault();
        openResearch(selected);
        closeSearch();
      }
      return;
    }
    if (event.key !== "Tab") return;

    const focusable = Array.from(
      searchDialogRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ) ?? [],
    );
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function updateResearch(
    researchId: string,
    updater: (research: ResearchRecord) => ResearchRecord,
  ) {
    setResearches((current) =>
      current.map((research) =>
        research.id === researchId ? updater(research) : research,
      ),
    );
  }

  function clearResearchTimer(researchId: string, attemptId?: string) {
    const entry = stageTimersRef.current.get(researchId);
    if (entry && (!attemptId || entry.attemptId === attemptId)) {
      window.clearInterval(entry.timer);
      stageTimersRef.current.delete(researchId);
    }
  }

  async function executeResearch(
    research: ResearchRecord,
    contextFiles: Attachment[] = research.attachments ?? [],
  ) {
    controllersRef.current.get(research.id)?.controller.abort();
    clearResearchTimer(research.id);
    const controller = new AbortController();
    const attemptId = crypto.randomUUID();
    controllersRef.current.set(research.id, { controller, attemptId });
    let draft = research.result ?? "";
    let passNumber = research.passesCompleted ?? 0;
    const durationLimit = DURATION_MS[research.duration];
    const deadline = research.deadline ?? null;
    let inputTokens = research.inputTokens;
    let outputTokens = research.outputTokens;

    const isCurrentAttempt = () =>
      controllersRef.current.get(research.id)?.attemptId === attemptId;

    function startStageUpdates() {
      clearResearchTimer(research.id);
      let stageIndex = 0;
      const stageTimer = window.setInterval(() => {
        if (!isCurrentAttempt()) return;
        const stage = RESEARCH_STAGES[stageIndex];
        if (!stage) return;

        updateResearch(research.id, (current) => {
          const completedLogs = current.logs.map((log) =>
            log.state === "active"
              ? { ...log, state: "done" as LogState }
              : log,
          );
          const stageProgress = Math.min(88, 18 + stageIndex * 15);
          return {
            ...current,
            progress:
              current.duration === "Instant"
                ? Math.max(current.progress, stageProgress)
                : current.progress,
            logs: [
              ...completedLogs,
              {
                id: `${research.id}-${attemptId}-pass-${passNumber + 1}-stage-${stageIndex}`,
                time: nowLabel(),
                title: stage.title,
                detail: stage.detail,
                state: "active",
              },
            ],
          };
        });
        stageIndex += 1;
      }, 1900);
      stageTimersRef.current.set(research.id, { timer: stageTimer, attemptId });
    }

    try {
      while (!controller.signal.aborted) {
        if (
          passNumber > 0 &&
          durationLimit !== 0 &&
          deadline !== null &&
          Date.now() >= deadline &&
          draft
        ) {
          break;
        }

        startStageUpdates();
        const response = await fetch("/api/ollama", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            topic: research.query,
            model: research.model,
            duration: research.duration,
            output: research.output,
            attachments: contextFiles,
            previousDraft: draft,
            passNumber: passNumber + 1,
          }),
          signal: controller.signal,
        });
        const data = (await response.json()) as {
          content?: string;
          promptTokens?: number;
          outputTokens?: number;
          error?: string;
        };

        if (!response.ok || !data.content) {
          throw new Error(
            data.error || "The local model returned an empty result.",
          );
        }
        if (!isCurrentAttempt() || controller.signal.aborted) return;

        clearResearchTimer(research.id, attemptId);
        draft = data.content;
        passNumber += 1;
        inputTokens += data.promptTokens ?? 0;
        outputTokens += data.outputTokens ?? 0;
        const finished =
          durationLimit === 0 ||
          (deadline !== null && Date.now() >= deadline);

        updateResearch(research.id, (current) => ({
          ...current,
          status: finished ? "completed" : "running",
          progress: finished ? 100 : current.progress,
          updatedAt: Date.now(),
          passesCompleted: passNumber,
          inputTokens,
          outputTokens,
          result: draft,
          error: undefined,
          logs: [
            ...current.logs.map((log) =>
              log.state === "active"
                ? { ...log, state: "done" as LogState }
                : log,
            ),
            {
              id: `${research.id}-${attemptId}-pass-${passNumber}-complete`,
              time: nowLabel(),
              title: finished
                ? "Research brief completed"
                : `Research pass ${passNumber} completed`,
              detail: finished
                ? `The synthesis is ready and can now be exported as ${research.output}.`
                : `A stronger draft has been saved locally. Aristo will keep researching until the ${research.duration.toLowerCase()} session ends.`,
              state: finished ? "done" : "active",
            },
          ],
        }));

        if (finished) {
          setToast("Research completed");
          return;
        }

        await new Promise((resolve) => window.setTimeout(resolve, 650));
      }

      if (controller.signal.aborted || !isCurrentAttempt()) return;
      clearResearchTimer(research.id, attemptId);
      updateResearch(research.id, (current) => ({
        ...current,
        status: "completed",
        progress: 100,
        updatedAt: Date.now(),
        result: draft || current.result,
        logs: [
          ...current.logs.map((log) =>
            log.state === "active"
              ? { ...log, state: "done" as LogState }
              : log,
          ),
          {
            id: `${research.id}-${attemptId}-deadline`,
            time: nowLabel(),
            title: "Research window completed",
            detail: `The ${research.duration.toLowerCase()} session reached its target and the latest draft was preserved.`,
            state: "done",
          },
        ],
      }));
      setToast("Research completed");
    } catch (error) {
      clearResearchTimer(research.id, attemptId);
      if (controller.signal.aborted || !isCurrentAttempt()) return;
      const message =
        error instanceof Error
          ? error.message
          : "The local model could not complete this research.";
      updateResearch(research.id, (current) => ({
        ...current,
        status: "failed",
        error: message,
        updatedAt: Date.now(),
        logs: [
          ...current.logs.map((log) =>
            log.state === "active" ? { ...log, state: "error" as LogState } : log,
          ),
          {
            id: `${research.id}-${attemptId}-error`,
            time: nowLabel(),
            title: "Local model interrupted",
            detail: message,
            state: "error",
          },
        ],
      }));
      setToast("Research needs attention");
    } finally {
      if (isCurrentAttempt()) {
        controllersRef.current.delete(research.id);
      }
    }
  }

  useEffect(() => {
    if (!hydrated || ollamaState !== "connected") return;
    const availableModelNames = models.map((candidate) => candidate.name);
    pauseUnrunnableResearches(availableModelNames);
    for (const research of researches) {
      if (
        research.status === "running" &&
        availableModelNames.includes(research.model) &&
        !controllersRef.current.has(research.id)
      ) {
        void executeResearch(research);
      }
    }
    // Running records are intentionally resumed from their last saved draft.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, models, ollamaState, researches]);

  function beginResearch(
    topic = query.trim(),
    selectedModel = model,
    selectedDuration = duration,
    selectedOutput = output,
    contextFiles = attachments,
  ) {
    if (!topic) {
      textareaRef.current?.focus();
      setToast("Write a research question first");
      return;
    }
    if (!selectedModel || ollamaState !== "connected") {
      setToast("Connect Ollama and choose a local model");
      return;
    }

    const id = crypto.randomUUID();
    const startedAt = Date.now();
    const durationMs = DURATION_MS[selectedDuration];
    const research: ResearchRecord = {
      id,
      title: topic.length > 58 ? `${topic.slice(0, 58).trim()}…` : topic,
      query: topic,
      status: "running",
      model: selectedModel,
      duration: selectedDuration,
      output: selectedOutput,
      progress: 8,
      elapsedSeconds: 0,
      updatedAt: startedAt,
      createdAt: startedAt,
      startedAt,
      deadline:
        typeof durationMs === "number" && durationMs > 0
          ? startedAt + durationMs
          : null,
      remainingMs: durationMs,
      passesCompleted: 0,
      attachments: contextFiles,
      inputTokens: 0,
      outputTokens: 0,
      logs: [
        {
          id: `${id}-start`,
          time: nowLabel(),
          title: "Research session started",
          detail: `${selectedModel} is preparing a ${selectedDuration.toLowerCase()} research plan for ${selectedOutput} output.`,
          state: "active",
        },
      ],
    };

    setResearches((current) => [research, ...current]);
    setActiveResearchId(id);
    setView("research");
    setMobileNavOpen(false);
    setQuery("");
    setAttachments([]);
    void executeResearch(research, contextFiles);
  }

  function pauseResearch(research: ResearchRecord) {
    controllersRef.current.get(research.id)?.controller.abort();
    controllersRef.current.delete(research.id);
    clearResearchTimer(research.id);
    updateResearch(research.id, (current) => {
      const now = Date.now();
      const elapsedSeconds = current.startedAt
        ? Math.max(
            current.elapsedSeconds,
            Math.floor((now - current.startedAt) / 1000),
          )
        : current.elapsedSeconds;
      return {
        ...current,
        status: "paused",
        elapsedSeconds,
        remainingMs:
          current.deadline === null || current.deadline === undefined
            ? null
            : Math.max(0, current.deadline - now),
        updatedAt: now,
        logs: [
          ...current.logs.map((log) =>
            log.state === "active"
              ? { ...log, state: "pending" as LogState }
              : log,
          ),
          {
            id: `${current.id}-pause-${now}`,
            time: nowLabel(),
            title: "Research paused",
            detail:
              "The latest completed draft and remaining time were saved on this device.",
            state: "pending",
          },
        ],
      };
    });
    setToast("Research paused");
  }

  function stopResearch(research: ResearchRecord) {
    controllersRef.current.get(research.id)?.controller.abort();
    controllersRef.current.delete(research.id);
    clearResearchTimer(research.id);
    updateResearch(research.id, (current) => {
      const now = Date.now();
      return {
        ...current,
        status: "cancelled",
        remainingMs:
          current.deadline === null || current.deadline === undefined
            ? null
            : Math.max(0, current.deadline - now),
        updatedAt: now,
        logs: [
          ...current.logs.map((log) =>
            log.state === "active"
              ? { ...log, state: "pending" as LogState }
              : log,
          ),
          {
            id: `${current.id}-stop-${now}`,
            time: nowLabel(),
            title: "Research stopped",
            detail: "No further model work will run unless this research is resumed.",
            state: "pending",
          },
        ],
      };
    });
    setToast("Research stopped");
  }

  function resumeResearch(research: ResearchRecord) {
    if (ollamaState !== "connected") {
      setToast("Reconnect Ollama before resuming");
      return;
    }
    const resumedAt = Date.now();
    const remaining =
      research.duration === "Instant"
        ? 0
        : research.remainingMs ?? DURATION_MS[research.duration];
    const resumed: ResearchRecord = {
      ...research,
      status: "running",
      error: undefined,
      updatedAt: resumedAt,
      startedAt: resumedAt - research.elapsedSeconds * 1000,
      deadline:
        typeof remaining === "number" && remaining > 0
          ? resumedAt + remaining
          : null,
      remainingMs: remaining,
      logs: [
        ...research.logs.map((log) =>
          log.state === "active" ? { ...log, state: "done" as LogState } : log,
        ),
        {
          id: `${research.id}-resume-${Date.now()}`,
          time: nowLabel(),
          title: "Research resumed",
          detail: "The local model is rebuilding context from the saved checkpoint.",
          state: "active",
        },
      ],
    };
    updateResearch(research.id, () => resumed);
    void executeResearch(resumed);
  }

  function openResearch(research: ResearchRecord) {
    setActiveResearchId(research.id);
    setView("research");
    setMobileNavOpen(false);
  }

  function createNewResearch() {
    setActiveResearchId(null);
    setView("research");
    setMobileNavOpen(false);
    window.setTimeout(() => textareaRef.current?.focus(), 120);
  }

  function deleteResearch(research: ResearchRecord) {
    if (!window.confirm(`Delete “${research.title}” from this device?`)) return;
    controllersRef.current.get(research.id)?.controller.abort();
    controllersRef.current.delete(research.id);
    clearResearchTimer(research.id);
    setResearches((current) =>
      current.filter((candidate) => candidate.id !== research.id),
    );
    if (activeResearchId === research.id) setActiveResearchId(null);
    setToast("Research deleted");
  }

  function renameResearch(research: ResearchRecord) {
    const nextTitle = window.prompt("Rename research", research.title)?.trim();
    if (!nextTitle || nextTitle === research.title) return;
    updateResearch(research.id, (current) => ({
      ...current,
      title: nextTitle,
      updatedAt: Date.now(),
    }));
    setToast("Research renamed");
  }

  async function handleFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    const supportedFiles = files.filter(
      (file) =>
        file.type.startsWith("text/") ||
        /\.(md|txt|csv|json|html|xml)$/i.test(file.name),
    );
    const next = await Promise.all(
      supportedFiles.map(async (file) => {
        return {
          name: file.name,
          size: file.size,
          content: (await file.text()).slice(0, 60_000),
        } satisfies Attachment;
      }),
    );
    setAttachments((current) => {
      const names = new Set(current.map((attachment) => attachment.name));
      return [...current, ...next.filter((attachment) => !names.has(attachment.name))];
    });
    event.target.value = "";
    if (supportedFiles.length === 0) {
      setToast("Attach a text, Markdown, CSV, JSON, HTML, or XML file");
    } else {
      setToast(
        `${supportedFiles.length} file${supportedFiles.length === 1 ? "" : "s"} attached`,
      );
    }
  }

  async function copyResult(research: ResearchRecord) {
    if (!research.result) return;
    await navigator.clipboard.writeText(research.result);
    setToast("Result copied");
  }

  async function exportResearch(research: ResearchRecord) {
    if (!research.result) return;
    setExportingId(research.id);
    const baseName = slugify(research.title);
    const title = research.title;
    const content = research.result;

    try {
      if (research.output === "MD" || research.output === "TXT") {
        downloadBlob(
          new Blob([content], {
            type:
              research.output === "MD" ? "text/markdown" : "text/plain",
          }),
          `${baseName}.${research.output.toLowerCase()}`,
        );
      } else if (research.output === "PDF") {
        const pdfMake = (await import("pdfmake/build/pdfmake")).default;
        const virtualFonts = (await import("pdfmake/build/vfs_fonts")).default;
        pdfMake.addVirtualFileSystem(virtualFonts);
        const body = content.split("\n").flatMap((line) => {
          if (!line.trim()) return [{ text: "", margin: [0, 2] }];
          if (line.startsWith("# ")) {
            return [{ text: line.slice(2), style: "reportTitle" }];
          }
          if (line.startsWith("## ")) {
            return [{ text: line.slice(3), style: "sectionHeading" }];
          }
          if (line.startsWith("### ")) {
            return [{ text: line.slice(4), style: "subheading" }];
          }
          if (line.startsWith("- ")) {
            return [{ ul: [line.slice(2)], margin: [0, 1, 0, 1] }];
          }
          return [{ text: line, margin: [0, 0, 0, 7] }];
        });
        const definition: Parameters<typeof pdfMake.createPdf>[0] = {
          pageSize: "A4",
          pageMargins: [52, 56, 52, 56],
          defaultStyle: { font: "Roboto", fontSize: 10.5, lineHeight: 1.35 },
          content: [
            { text: title, style: "documentTitle" },
            {
              text: `Aristo · ${research.model} · ${research.duration}`,
              style: "metadata",
            },
            ...body,
          ],
          styles: {
            documentTitle: { fontSize: 24, bold: true, margin: [0, 0, 0, 7] },
            metadata: { fontSize: 8.5, color: "#76502a", margin: [0, 0, 0, 24] },
            reportTitle: { fontSize: 18, bold: true, margin: [0, 8, 0, 10] },
            sectionHeading: { fontSize: 14, bold: true, margin: [0, 16, 0, 6] },
            subheading: { fontSize: 11.5, bold: true, margin: [0, 10, 0, 4] },
          },
          footer: (currentPage, pageCount) => ({
            text: `${currentPage} / ${pageCount}`,
            alignment: "center",
            color: "#756f66",
            fontSize: 8,
          }),
        };
        pdfMake.createPdf(definition).download(`${baseName}.pdf`);
      } else if (research.output === "DOCX") {
        const { Document, HeadingLevel, Packer, Paragraph } = await import("docx");
        const children = [
          new Paragraph({ text: title, heading: HeadingLevel.TITLE }),
          ...content.split("\n").map(
            (line) =>
              new Paragraph({
                text: line.replace(/^(?:#+|-)\s/, ""),
                heading: line.startsWith("## ")
                  ? HeadingLevel.HEADING_1
                  : undefined,
                bullet: line.startsWith("- ") ? { level: 0 } : undefined,
              }),
          ),
        ];
        const document = new Document({
          sections: [{ properties: {}, children }],
        });
        downloadBlob(
          await Packer.toBlob(document),
          `${baseName}.docx`,
        );
      } else if (research.output === "XLSX") {
        const XLSX = await import("xlsx");
        let section = "Research brief";
        const rows: string[][] = [];
        for (const rawLine of content.split("\n")) {
          const line = rawLine.trim();
          if (!line) continue;
          if (/^#{1,3}\s/.test(line)) {
            section = line.replace(/^#{1,3}\s/, "");
            continue;
          }
          rows.push([
            section,
            line.startsWith("- ") ? "Finding" : "Narrative",
            line.replace(/^-\s/, ""),
          ]);
        }
        const sheet = XLSX.utils.aoa_to_sheet([
          [title],
          [`Model: ${research.model}`],
          [`Duration: ${research.duration}`],
          [],
          ["Section", "Type", "Content"],
          ...rows,
        ]);
        sheet["!cols"] = [{ wch: 28 }, { wch: 14 }, { wch: 92 }];
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, sheet, "Research");
        XLSX.writeFile(workbook, `${baseName}.xlsx`);
      } else if (research.output === "PPTX") {
        const PptxGenJS = (await import("pptxgenjs")).default;
        const deck = new PptxGenJS();
        deck.layout = "LAYOUT_WIDE";
        deck.author = "Aristo";
        deck.subject = research.query;
        deck.title = research.title;
        deck.theme = {
          headFontFace: "Times New Roman",
          bodyFontFace: "Times New Roman",
          lang: "en-US",
        };
        const titleSlide = deck.addSlide();
        titleSlide.background = { color: "FBFAF7" };
        titleSlide.addText(title, {
          x: 0.75,
          y: 1.45,
          w: 9.8,
          h: 1.4,
          fontFace: "Times New Roman",
          fontSize: 30,
          bold: true,
          color: "191714",
          margin: 0,
        });
        titleSlide.addText("Research brief · Aristo", {
          x: 0.78,
          y: 3.2,
          w: 4,
          h: 0.4,
          fontFace: "Times New Roman",
          fontSize: 14,
          color: "9A6B36",
          margin: 0,
        });
        const paragraphs = content
          .replace(/^#+\s/gm, "")
          .split(/\n\n+/)
          .filter(Boolean);
        const chunks: string[] = [];
        let currentChunk = "";
        for (const paragraph of paragraphs) {
          if (currentChunk && currentChunk.length + paragraph.length > 950) {
            chunks.push(currentChunk);
            currentChunk = paragraph;
          } else {
            currentChunk = currentChunk
              ? `${currentChunk}\n\n${paragraph}`
              : paragraph;
          }
        }
        if (currentChunk) chunks.push(currentChunk);
        for (const chunk of chunks) {
          const slide = deck.addSlide();
          slide.background = { color: "FBFAF7" };
          slide.addText("Research findings", {
            x: 0.75,
            y: 0.55,
            w: 5,
            h: 0.45,
            fontSize: 21,
            bold: true,
            color: "191714",
            margin: 0,
          });
          slide.addText(chunk, {
            x: 0.78,
            y: 1.25,
            w: 11.5,
            h: 5.5,
            fontSize: 15,
            color: "37322C",
            fit: "shrink",
            valign: "top",
            margin: 0,
          });
        }
        await deck.writeFile({ fileName: `${baseName}.pptx` });
      }
      setToast(`${research.output} downloaded`);
    } catch {
      setToast("This export could not be created");
    } finally {
      setExportingId(null);
    }
  }

  function renderWelcome() {
    return (
      <section className="welcome-view">
        <div className="welcome-center">
          <div className="eyebrow">
            <span /> Private by design · Powered by Ollama
          </div>
          <h1>
            Welcome, I am Aristo.
            <br />
            <em>Let&apos;s research.</em>
          </h1>
          <p>
            Ask a question, choose how deeply to investigate it, and let a local
            model turn the work into a considered brief.
          </p>
          <ResearchComposer
            query={query}
            setQuery={setQuery}
            models={models}
            model={model}
            setModel={setModel}
            duration={duration}
            setDuration={setDuration}
            output={output}
            setOutput={setOutput}
            attachments={attachments}
            removeAttachment={(name) =>
              setAttachments((current) =>
                current.filter((attachment) => attachment.name !== name),
              )
            }
            onFiles={handleFiles}
            onSubmit={() => beginResearch()}
            disabled={!query.trim() || !model || ollamaState !== "connected"}
            textareaRef={textareaRef}
            fileInputRef={fileInputRef}
          />
          <div className="composer-hint">
            <span>Enter to research</span>
            <span>Shift + Enter for a new line</span>
            <span>/ to focus</span>
          </div>
        </div>
      </section>
    );
  }

  function renderResearch(research: ResearchRecord) {
    return (
      <section className="research-view">
        <header className="research-topbar">
          <button
            type="button"
            className="back-to-new"
            onClick={createNewResearch}
          >
            <ChevronLeft size={16} aria-hidden="true" />
            New research
          </button>
          <div className="research-actions">
            {research.status === "running" && (
              <>
                <button
                  type="button"
                  className="soft-button"
                  onClick={() => pauseResearch(research)}
                >
                  <Pause size={15} aria-hidden="true" /> Pause
                </button>
                <button
                  type="button"
                  className="icon-button"
                  onClick={() => stopResearch(research)}
                  aria-label="Stop research"
                  title="Stop research"
                >
                  <Square size={14} aria-hidden="true" />
                </button>
              </>
            )}
            {(research.status === "paused" ||
              research.status === "cancelled" ||
              research.status === "failed") && (
              <button
                type="button"
                className="soft-button"
                onClick={() => resumeResearch(research)}
              >
                <Play size={15} aria-hidden="true" /> Resume
              </button>
            )}
            {research.status === "completed" && (
              <>
                <button
                  type="button"
                  className="icon-button"
                  onClick={() => void copyResult(research)}
                  aria-label="Copy result"
                  title="Copy result"
                >
                  <Copy size={16} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="primary-small-button"
                  onClick={() => void exportResearch(research)}
                  disabled={exportingId === research.id}
                >
                  {exportingId === research.id ? (
                    <Loader2 size={15} className="spin" aria-hidden="true" />
                  ) : (
                    <Download size={15} aria-hidden="true" />
                  )}
                  Download {research.output}
                </button>
              </>
            )}
          </div>
        </header>

        <div className="research-scroll">
          <article className="research-article">
            <div className="research-kicker">
              <StatusBadge status={research.status} />
              <span>{research.model}</span>
              <span>{research.duration}</span>
              <span>{research.output}</span>
            </div>
            <h1>{research.title}</h1>
            <p className="research-question">{research.query}</p>

            <div className="research-progress-row">
              <div className="research-progress-copy">
                <span>{research.progress}%</span>
                <span>{formatElapsed(research.elapsedSeconds)} elapsed</span>
              </div>
              <div
                className="progress-track"
                role="progressbar"
                aria-label={`Research progress for ${research.title}`}
                aria-valuenow={research.progress}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <span style={{ width: `${research.progress}%` }} />
              </div>
            </div>

            <section className="live-work" aria-labelledby="live-work-title">
              <div className="section-heading-row">
                <div>
                  <span className="section-label">Working notes</span>
                  <h2 id="live-work-title">Live research activity</h2>
                </div>
                {research.status === "running" && (
                  <span className="live-indicator">
                    <span /> Live
                  </span>
                )}
              </div>
              <div
                className="timeline"
                aria-live="polite"
                aria-busy={research.status === "running"}
              >
                {research.logs.map((log, index) => (
                  <div className={`timeline-item is-${log.state}`} key={log.id}>
                    <div className="timeline-rail">
                      <span className="timeline-node">
                        {log.state === "done" ? (
                          <Check size={12} aria-hidden="true" />
                        ) : log.state === "active" ? (
                          <Loader2 size={12} className="spin" aria-hidden="true" />
                        ) : log.state === "error" ? (
                          <X size={12} aria-hidden="true" />
                        ) : (
                          <Clock size={11} aria-hidden="true" />
                        )}
                      </span>
                      {index < research.logs.length - 1 && <span className="timeline-line" />}
                    </div>
                    <div className="timeline-copy">
                      <time>{log.time}</time>
                      <h3>{log.title}</h3>
                      <p>{log.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {research.error && (
              <div className="error-card" role="alert">
                <WifiOff size={19} aria-hidden="true" />
                <div>
                  <strong>The local model needs attention</strong>
                  <p>{research.error}</p>
                </div>
                <button type="button" onClick={() => resumeResearch(research)}>
                  Retry
                </button>
              </div>
            )}

            {research.result && (
              <section className="result-card" aria-labelledby="result-title">
                <div className="result-card-header">
                  <div>
                    <span className="section-label">Research output</span>
                    <h2 id="result-title">Completed brief</h2>
                  </div>
                  <div className="result-meta">
                    <span>{formatTokens(research.inputTokens)} input</span>
                    <span>{formatTokens(research.outputTokens)} output</span>
                  </div>
                </div>
                <ResearchMarkdown content={research.result} />
                <div className="result-footer">
                  <span>
                    <BookOpen size={15} aria-hidden="true" /> Local synthesis — verify
                    time-sensitive claims
                  </span>
                  <div>
                    <button
                      type="button"
                      className="soft-button"
                      onClick={() => void copyResult(research)}
                    >
                      <Copy size={14} aria-hidden="true" /> Copy
                    </button>
                    <button
                      type="button"
                      className="soft-button"
                      onClick={() =>
                        beginResearch(
                          research.query,
                          research.model,
                          research.duration,
                          research.output,
                          [],
                        )
                      }
                    >
                      <RotateCcw size={14} aria-hidden="true" /> Regenerate
                    </button>
                  </div>
                </div>
              </section>
            )}
          </article>
        </div>

        <div className="compact-composer-wrap">
          <ResearchComposer
            query={query}
            setQuery={setQuery}
            models={models}
            model={model}
            setModel={setModel}
            duration={duration}
            setDuration={setDuration}
            output={output}
            setOutput={setOutput}
            attachments={attachments}
            removeAttachment={(name) =>
              setAttachments((current) =>
                current.filter((attachment) => attachment.name !== name),
              )
            }
            onFiles={handleFiles}
            onSubmit={() => beginResearch()}
            disabled={!query.trim() || !model || ollamaState !== "connected"}
            compact
            textareaRef={textareaRef}
            fileInputRef={fileInputRef}
          />
        </div>
      </section>
    );
  }

  function renderArchive() {
    return (
      <section className="page-view archive-view">
        <header className="page-header">
          <div>
            <span className="section-label">Your library</span>
            <h1>Research archive</h1>
            <p>Every question, checkpoint, and finished brief — kept locally.</p>
          </div>
          <button type="button" className="primary-small-button" onClick={createNewResearch}>
            <Plus size={16} aria-hidden="true" /> New research
          </button>
        </header>

        <div className="archive-toolbar">
          <label className="archive-search">
            <Search size={17} aria-hidden="true" />
            <input
              value={archiveQuery}
              onChange={(event) => setArchiveQuery(event.target.value)}
              placeholder="Search title, question, or model"
              aria-label="Search archive"
            />
          </label>
          <label className="archive-filter">
            <span>Status</span>
            <select
              value={archiveStatus}
              onChange={(event) => setArchiveStatus(event.target.value)}
              aria-label="Filter by status"
            >
              <option value="all">All research</option>
              <option value="running">Running</option>
              <option value="completed">Completed</option>
              <option value="paused">Paused</option>
              <option value="failed">Failed</option>
              <option value="cancelled">Cancelled</option>
            </select>
            <ChevronDown size={13} aria-hidden="true" />
          </label>
        </div>

        <div className="archive-table-wrap">
          <table className="archive-table">
            <thead>
              <tr>
                <th>Research</th>
                <th>Status</th>
                <th>Model</th>
                <th>Duration</th>
                <th>Output</th>
                <th>Updated</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {filteredArchive.map((research) => (
                <tr key={research.id}>
                  <td>
                    <button
                      type="button"
                      className="archive-title-cell"
                      onClick={() => openResearch(research)}
                    >
                      <strong>{research.title}</strong>
                      <span>{research.query}</span>
                    </button>
                  </td>
                  <td>
                    <StatusBadge status={research.status} />
                  </td>
                  <td className="mono-cell">{research.model}</td>
                  <td>{research.duration}</td>
                  <td>
                    <span className="format-chip">{research.output}</span>
                  </td>
                  <td>{formatRelativeTime(research.updatedAt, research.status)}</td>
                  <td>
                    <div className="table-actions">
                      {research.result && (
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            void exportResearch(research);
                          }}
                          aria-label={`Download ${research.title}`}
                          title="Download"
                        >
                          <Download size={15} aria-hidden="true" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          deleteResearch(research);
                        }}
                        aria-label={`Delete ${research.title}`}
                        title="Delete"
                      >
                        <Trash2 size={15} aria-hidden="true" />
                      </button>
                      <ChevronRight size={15} aria-hidden="true" />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filteredArchive.length === 0 && (
            <div className="empty-state">
              <Archive size={26} aria-hidden="true" />
              <h2>No research found</h2>
              <p>Try a different search or status filter.</p>
            </div>
          )}
        </div>
      </section>
    );
  }

  function renderDashboard() {
    const active = researches.filter((research) => research.status === "running");
    const peak = Math.max(
      0,
      ...researches.map(
        (research) => research.inputTokens + research.outputTokens,
      ),
    );
    const longest = Math.max(0, ...researches.map((research) => research.elapsedSeconds));
    const latestGpu = hardware?.usage ?? 0;
    const tokenPoints = [
      0,
      ...[...researches]
        .sort((left, right) => left.createdAt - right.createdAt)
        .map((research) => research.inputTokens + research.outputTokens),
    ];
    const dayStreak = calculateDayStreak(researches);

    return (
      <section className="page-view dashboard-view">
        <header className="page-header dashboard-header">
          <div>
            <span className="section-label">Local intelligence</span>
            <h1>Research dashboard</h1>
            <p>A quiet view of the work your machine is doing.</p>
          </div>
          <div className={`dashboard-live ${hardware ? "" : "is-offline"}`}>
            <span /> {hardware ? "Live telemetry" : "Telemetry unavailable"}
          </div>
        </header>

        <div className="metric-grid">
          <article className="metric-card">
            <div className="metric-icon"><Zap size={18} aria-hidden="true" /></div>
            <span>Total tokens</span>
            <strong>{formatTokens(totalTokens)}</strong>
            <small>Across {researches.length} research sessions</small>
          </article>
          <article className="metric-card">
            <div className="metric-icon"><BarChart3 size={18} aria-hidden="true" /></div>
            <span>Peak tokens</span>
            <strong>{formatTokens(peak)}</strong>
            <small>Largest single research session</small>
          </article>
          <article className="metric-card">
            <div className="metric-icon"><Sparkles size={18} aria-hidden="true" /></div>
            <span>Day streak</span>
            <strong>{dayStreak} day{dayStreak === 1 ? "" : "s"}</strong>
            <small>Calculated from this local archive</small>
          </article>
          <article className="metric-card">
            <div className="metric-icon"><Clock size={18} aria-hidden="true" /></div>
            <span>Longest research</span>
            <strong>{formatElapsed(longest)}</strong>
            <small>Deep work, kept on this device</small>
          </article>
        </div>

        <div className="dashboard-grid">
          <article className="chart-card device-card">
            <div className="chart-card-header">
              <div>
                <span className="section-label">Device usage</span>
                <h2>{hardware?.name ?? "Waiting for local telemetry"}</h2>
              </div>
              <div className="chart-value">
                <strong>{hardware ? `${latestGpu}%` : "—"}</strong>
                <span>{hardware?.kind ?? "device"} workload</span>
              </div>
            </div>
            <WaveChart
              points={gpuPoints}
              id="gpu"
              label="Recent GPU workload trend"
            />
            <div className="chart-axis-labels">
              <span>60 min ago</span>
              <span>30 min</span>
              <span>Now</span>
            </div>
            <div className="device-stats">
              <span><Cpu size={14} aria-hidden="true" /> {hardware?.source ?? "Local metrics"}</span>
              <span>
                {hardware
                  ? `${formatMemory(hardware.memoryUsedMB)} / ${formatMemory(hardware.memoryTotalMB)}`
                  : "Memory —"}
              </span>
              <span>
                {hardware?.temperature === null || hardware?.temperature === undefined
                  ? "Temperature —"
                  : `${hardware.temperature}°C`}
              </span>
            </div>
          </article>

          <article className="chart-card token-card">
            <div className="chart-card-header">
              <div>
                <span className="section-label">Token usage</span>
                <h2>Research volume</h2>
              </div>
              <div className="chart-value">
                <strong>{formatTokens(totalTokens)}</strong>
                <span>all time</span>
              </div>
            </div>
            <WaveChart
              points={tokenPoints}
              id="tokens"
              label="Token usage trend"
            />
            <div className="chart-axis-labels">
              <span>Mon</span>
              <span>Thu</span>
              <span>Today</span>
            </div>
            <div className="token-legend">
              <span><i className="legend-input" /> Combined input + output tokens per research</span>
            </div>
          </article>
        </div>

        <section className="active-research-card">
          <div className="section-heading-row">
            <div>
              <span className="section-label">In progress</span>
              <h2>Active research</h2>
            </div>
            <span className="active-count">{active.length} active</span>
          </div>
          <div className="active-list">
            {active.length > 0 ? (
              active.map((research) => (
                <button
                  type="button"
                  key={research.id}
                  onClick={() => openResearch(research)}
                  className="active-row"
                >
                  <span className="active-spinner"><Loader2 size={16} className="spin" /></span>
                  <span className="active-copy">
                    <strong>{research.title}</strong>
                    <small>{research.model} · {research.duration} · {research.output}</small>
                  </span>
                  <span className="active-progress">
                    <span><i style={{ width: `${research.progress}%` }} /></span>
                    <small>{research.progress}%</small>
                  </span>
                  <span className="active-tokens">
                    {formatTokens(research.inputTokens + research.outputTokens)} tokens
                  </span>
                  <ChevronRight size={17} aria-hidden="true" />
                </button>
              ))
            ) : (
              <div className="active-empty">
                <CheckCircle2 size={20} aria-hidden="true" /> Nothing is running right now.
              </div>
            )}
          </div>
        </section>
      </section>
    );
  }

  return (
    <div className={`aristo-shell ${sidebarCollapsed ? "sidebar-collapsed" : ""}`}>
      <Sidebar
        view={view}
        collapsed={sidebarCollapsed}
        mobileOpen={mobileNavOpen}
        researches={researches}
        relativeNow={relativeNow}
        ollamaState={ollamaState}
        onCollapse={() => setSidebarCollapsed((current) => !current)}
        onCloseMobile={() => setMobileNavOpen(false)}
        onView={(nextView) => {
          setView(nextView);
          setMobileNavOpen(false);
        }}
        onNew={createNewResearch}
        onSearch={openSearch}
        onOpenResearch={openResearch}
        onDelete={deleteResearch}
        onRename={renameResearch}
        onRefreshModels={() => void refreshModels()}
      />

      <main className="main-area">
        <div className="mobile-header">
          <button
            type="button"
            className="icon-button"
            onClick={() => setMobileNavOpen(true)}
            aria-label="Open navigation"
            aria-expanded={mobileNavOpen}
            aria-controls="aristo-sidebar"
          >
            <Menu size={19} aria-hidden="true" />
          </button>
          <button type="button" className="mobile-brand" onClick={createNewResearch}>
            <span className="brand-mark">A</span>
            Aristo
          </button>
          <button
            type="button"
            className="icon-button"
            onClick={openSearch}
            aria-label="Search research"
          >
            <Search size={18} aria-hidden="true" />
          </button>
        </div>
        {view === "research"
          ? activeResearch
            ? renderResearch(activeResearch)
            : renderWelcome()
          : view === "archive"
            ? renderArchive()
            : renderDashboard()}
      </main>

      {searchOpen && (
        <div className="search-overlay" role="presentation" onMouseDown={closeSearch}>
          <section
            ref={searchDialogRef}
            className="search-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="search-title"
            onKeyDown={handleSearchKeyDown}
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="search-input-row">
              <Search size={19} aria-hidden="true" />
              <input
                autoFocus
                value={searchQuery}
                onChange={(event) => {
                  setSearchQuery(event.target.value);
                  setSearchIndex(0);
                }}
                placeholder="Search every research…"
                aria-label="Search every research"
              />
              <button type="button" onClick={closeSearch}>Esc</button>
            </div>
            <div className="search-results">
              <span className="search-results-label" id="search-title">
                {searchQuery ? "Matching research" : "Recent research"}
              </span>
              {globalSearchResults.length > 0 ? (
                globalSearchResults.slice(0, 7).map((research, index) => (
                  <button
                    type="button"
                    key={research.id}
                    className={searchIndex === index ? "is-selected" : ""}
                    onClick={() => {
                      openResearch(research);
                      closeSearch();
                    }}
                  >
                    <span className="search-result-icon">
                      {research.status === "running" ? (
                        <Loader2 size={16} className="spin" />
                      ) : (
                        <FileText size={16} />
                      )}
                    </span>
                    <span>
                      <strong>{research.title}</strong>
                      <small>{research.query}</small>
                    </span>
                    <StatusBadge status={research.status} />
                  </button>
                ))
              ) : (
                <div className="search-empty">No research matches that phrase.</div>
              )}
            </div>
            <footer>
              <span><kbd>↑</kbd><kbd>↓</kbd> to navigate</span>
              <span><kbd>↵</kbd> to open</span>
            </footer>
          </section>
        </div>
      )}

      {toast && (
        <div className="toast" role="status">
          <CheckCircle2 size={16} aria-hidden="true" /> {toast}
        </div>
      )}
    </div>
  );
}
