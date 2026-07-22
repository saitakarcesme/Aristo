"use client";

import {
  Archive,
  BarChart3,
  BookOpen,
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
  Square,
  Trash2,
  Wifi,
  WifiOff,
  X,
  Zap,
} from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { ChangeEvent, KeyboardEvent, ReactNode } from "react";
import {
  createResearchArtifact,
  createResearchFilename,
  parseResearchMarkdown,
} from "./lib/research-export";
import type { ResearchInlineSpan } from "./lib/research-export";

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
  backendId?: string;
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
  id: string;
  name: string;
  backendId: string;
  backendLabel: string;
  size?: number;
  digest?: string;
  capabilities?: string[];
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

const MAX_RESEARCH_LOGS = 24;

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

function appendResearchLog(
  logs: ResearchLog[],
  nextLog: ResearchLog,
  settleActiveAs: LogState = "done",
) {
  const settledLogs = logs.map((log) =>
    log.state === "active" ? { ...log, state: settleActiveAs } : log,
  );
  const combined = [...settledLogs, nextLog];
  if (combined.length <= MAX_RESEARCH_LOGS) return combined;
  return [combined[0], ...combined.slice(-(MAX_RESEARCH_LOGS - 1))];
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

function formatWorkedFor(totalSeconds: number) {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainingSeconds = seconds % 60;
  const parts: string[] = [];
  if (hours) parts.push(`${hours} hour${hours === 1 ? "" : "s"}`);
  if (minutes) parts.push(`${minutes} minute${minutes === 1 ? "" : "s"}`);
  if (!hours && (!minutes || remainingSeconds)) {
    parts.push(
      `${remainingSeconds} second${remainingSeconds === 1 ? "" : "s"}`,
    );
  }
  return parts.slice(0, 2).join(" ");
}

function formatModelSize(bytes?: number) {
  if (!bytes || !Number.isFinite(bytes)) return "";
  return `${(bytes / 1024 ** 3).toFixed(bytes >= 10 * 1024 ** 3 ? 0 : 1)} GB`;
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
      {statusLabel[status]}
    </span>
  );
}

function ActivityEntries({ logs }: { logs: ResearchLog[] }) {
  return (
    <div
      className="timeline"
      role="log"
      aria-live="polite"
      aria-relevant="additions text"
    >
      {logs.map((log) => (
        <article className={`timeline-item is-${log.state}`} key={log.id}>
          <div className="timeline-copy">
            <div className="timeline-heading">
              <h3>{log.title}</h3>
              <time>{log.time}</time>
            </div>
            <p>{log.detail}</p>
          </div>
        </article>
      ))}
    </div>
  );
}

function CompletedActivity({ logs }: { logs: ResearchLog[] }) {
  const [open, setOpen] = useState(false);

  return (
    <details
      className="completed-activity"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary>
        <span>Research activity</span>
        <small>
          {logs.length} update{logs.length === 1 ? "" : "s"}
        </small>
      </summary>
      {open && <ActivityEntries logs={logs} />}
    </details>
  );
}

function MarkdownInline({ spans }: { spans: ResearchInlineSpan[] }) {
  return spans.map((span, index) => {
    let node: ReactNode = span.text;
    if (span.code) node = <code>{node}</code>;
    if (span.bold) node = <strong>{node}</strong>;
    if (span.italic) node = <em>{node}</em>;
    if (span.strike) node = <s>{node}</s>;
    if (span.href) {
      node = (
        <a href={span.href} target="_blank" rel="noreferrer">
          {node}
        </a>
      );
    }
    return <span key={`${index}-${span.text.slice(0, 12)}`}>{node}</span>;
  });
}

function ResearchMarkdown({ content }: { content: string }) {
  const blocks = useMemo(() => parseResearchMarkdown(content), [content]);
  return (
    <div className="research-markdown">
      {blocks.map((block, index) => {
        const key = `${index}-${block.type}`;
        if (block.type === "heading") {
          if (block.level <= 1) {
            return <h2 key={key}><MarkdownInline spans={block.content} /></h2>;
          }
          if (block.level === 2) {
            return <h3 key={key}><MarkdownInline spans={block.content} /></h3>;
          }
          return <h4 key={key}><MarkdownInline spans={block.content} /></h4>;
        }
        if (block.type === "paragraph") {
          return <p key={key}><MarkdownInline spans={block.content} /></p>;
        }
        if (block.type === "list") {
          const List = block.ordered ? "ol" : "ul";
          return (
            <List className="markdown-list" key={key} start={block.ordered ? block.start : undefined}>
              {block.items.map((item, itemIndex) => (
                <li
                  key={`${key}-${itemIndex}`}
                  style={{ marginLeft: `${item.level * 18}px` }}
                >
                  <MarkdownInline spans={item.content} />
                </li>
              ))}
            </List>
          );
        }
        if (block.type === "table") {
          return (
            <div className="markdown-table-wrap" key={key}>
              <table>
                <thead>
                  <tr>
                    {block.headers.map((cell, cellIndex) => (
                      <th key={cellIndex}><MarkdownInline spans={cell} /></th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {block.rows.map((row, rowIndex) => (
                    <tr key={rowIndex}>
                      {row.map((cell, cellIndex) => (
                        <td key={cellIndex}><MarkdownInline spans={cell} /></td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        if (block.type === "quote") {
          return <blockquote key={key}><MarkdownInline spans={block.content} /></blockquote>;
        }
        if (block.type === "code") {
          return <pre key={key}><code>{block.text}</code></pre>;
        }
        return <hr key={key} />;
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

type SelectOption = {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
};

function SharpSelect({
  label,
  title,
  value,
  options,
  onChange,
  icon,
  placement = "bottom",
}: {
  label: string;
  title: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  icon: ReactNode;
  placement?: "top" | "bottom";
}) {
  const id = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [open, setOpen] = useState(false);
  const selectedIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  const [activeIndex, setActiveIndex] = useState(selectedIndex);
  const selected = options[selectedIndex];

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", handleOutside);
    return () => document.removeEventListener("pointerdown", handleOutside);
  }, [open]);

  useEffect(() => {
    if (!open || activeIndex < 0) return;
    optionRefs.current[activeIndex]?.scrollIntoView({
      block: "nearest",
      inline: "nearest",
    });
  }, [activeIndex, open]);

  function moveActive(direction: 1 | -1) {
    if (options.length === 0) return;
    let next = activeIndex;
    for (let attempts = 0; attempts < options.length; attempts += 1) {
      next = (next + direction + options.length) % options.length;
      if (!options[next]?.disabled) break;
    }
    setActiveIndex(next);
  }

  function choose(option: SelectOption) {
    if (option.disabled) return;
    onChange(option.value);
    setActiveIndex(options.indexOf(option));
    setOpen(false);
    triggerRef.current?.focus();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        setActiveIndex(selectedIndex);
        setOpen(true);
      } else {
        moveActive(event.key === "ArrowDown" ? 1 : -1);
      }
      return;
    }
    if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      const ordered = event.key === "Home" ? options : [...options].reverse();
      const edgeOption = ordered.find((option) => !option.disabled);
      if (edgeOption) setActiveIndex(options.indexOf(edgeOption));
      setOpen(true);
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (open && options[activeIndex]) choose(options[activeIndex]);
      else setOpen(true);
      return;
    }
    if (event.key === "Escape" && open) {
      event.preventDefault();
      setOpen(false);
      return;
    }
    if (event.key === "Tab" && open) setOpen(false);
  }

  return (
    <div
      ref={rootRef}
      className={`sharp-select is-${placement} ${open ? "is-open" : ""}`}
      onKeyDown={handleKeyDown}
    >
      <button
        ref={triggerRef}
        type="button"
        className="select-chip"
        title={title}
        role="combobox"
        aria-label={`${label}: ${selected?.label ?? "Unavailable"}`}
        aria-expanded={open}
        aria-controls={`${id}-listbox`}
        aria-activedescendant={
          open && activeIndex >= 0 ? `${id}-option-${activeIndex}` : undefined
        }
        onClick={() => {
          const fallbackIndex = options.findIndex((option) => !option.disabled);
          setActiveIndex(selectedIndex >= 0 ? selectedIndex : fallbackIndex);
          setOpen((current) => !current);
        }}
      >
        {icon}
        <span className="select-chip-value">{selected?.label ?? "Unavailable"}</span>
        <ChevronDown size={12} aria-hidden="true" />
      </button>
      {open && (
        <div
          className="select-popover"
          id={`${id}-listbox`}
          role="listbox"
          aria-label={label}
        >
          {options.map((option, index) => (
            <button
              ref={(element) => {
                optionRefs.current[index] = element;
              }}
              type="button"
              id={`${id}-option-${index}`}
              role="option"
              tabIndex={-1}
              aria-selected={option.value === value}
              disabled={option.disabled}
              className={`${index === activeIndex ? "is-active" : ""} ${
                option.value === value ? "is-selected" : ""
              }`}
              key={option.value || `empty-${index}`}
              onPointerDown={(event) => event.preventDefault()}
              onPointerMove={() => setActiveIndex(index)}
              onClick={() => choose(option)}
            >
              <span>{option.label}</span>
              {option.description && <small>{option.description}</small>}
            </button>
          ))}
        </div>
      )}
    </div>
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
          <SharpSelect
            label="Select local model"
            title="Local Ollama model"
            value={model}
            onChange={setModel}
            placement={compact ? "top" : "bottom"}
            icon={<Cpu size={14} aria-hidden="true" />}
            options={
              models.length
                ? models.map((localModel) => ({
                    value: localModel.id,
                    label: localModel.name,
                    description: [
                      localModel.backendLabel,
                      localModel.details?.parameter_size,
                      localModel.details?.quantization_level,
                      formatModelSize(localModel.size),
                    ]
                      .filter(Boolean)
                      .join(" · "),
                  }))
                : [{ value: "", label: "No local model", disabled: true }]
            }
          />
          <SharpSelect
            label="Select research duration"
            title="Research duration"
            value={duration}
            onChange={setDuration}
            placement={compact ? "top" : "bottom"}
            icon={<Clock size={14} aria-hidden="true" />}
            options={DURATION_OPTIONS.map((option) => ({
              value: option,
              label: option,
            }))}
          />
          <SharpSelect
            label="Select output format"
            title="Output format"
            value={output}
            onChange={(value) => setOutput(value as OutputFormat)}
            placement={compact ? "top" : "bottom"}
            icon={<FileOutput size={14} aria-hidden="true" />}
            options={OUTPUT_OPTIONS.map((option) => ({
              value: option,
              label: option,
            }))}
          />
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
  searchOpen: boolean;
  researches: ResearchRecord[];
  ollamaState: "checking" | "connected" | "offline";
  onCollapse: () => void;
  onCloseMobile: () => void;
  onView: (view: View) => void;
  onNew: () => void;
  onSearch: () => void;
  onOpenResearch: (research: ResearchRecord) => void;
  onRefreshModels: () => void;
};

function Sidebar({
  view,
  collapsed,
  mobileOpen,
  searchOpen,
  researches,
  ollamaState,
  onCollapse,
  onCloseMobile,
  onView,
  onNew,
  onSearch,
  onOpenResearch,
  onRefreshModels,
}: SidebarProps) {
  const sidebarRef = useRef<HTMLElement>(null);
  const closeMobileRef = useRef(onCloseMobile);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    closeMobileRef.current = onCloseMobile;
  }, [onCloseMobile]);

  useEffect(() => {
    if (!mobileOpen) return;
    returnFocusRef.current = document.activeElement as HTMLElement | null;
    const animationFrame = window.requestAnimationFrame(() => {
      const preferredTarget = sidebarRef.current?.querySelector<HTMLElement>(
        ".mobile-close-button",
      );
      const firstTarget = sidebarRef.current?.querySelector<HTMLElement>(
        'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
      );
      (preferredTarget ?? firstTarget)?.focus();
    });

    function handleMobileKeys(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        closeMobileRef.current();
        return;
      }
      if (event.key !== "Tab" || !sidebarRef.current) return;
      const focusable = Array.from(
        sidebarRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => element.getClientRects().length > 0);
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

    document.addEventListener("keydown", handleMobileKeys, true);
    return () => {
      window.cancelAnimationFrame(animationFrame);
      document.removeEventListener("keydown", handleMobileKeys, true);
      const returnTarget = returnFocusRef.current;
      returnFocusRef.current = null;
      window.setTimeout(() => {
        const anotherModalIsOpen = document.querySelector(
          '[role="dialog"][aria-modal="true"]',
        );
        if (!anotherModalIsOpen && returnTarget?.isConnected) returnTarget.focus();
      }, 0);
    };
  }, [mobileOpen]);

  return (
    <>
      <button
        type="button"
        className={`sidebar-scrim ${mobileOpen ? "is-visible" : ""}`}
        onClick={onCloseMobile}
        aria-label="Close navigation"
        tabIndex={-1}
      />
      <aside
        ref={sidebarRef}
        id="aristo-sidebar"
        className={`sidebar ${collapsed ? "is-collapsed" : ""} ${
          mobileOpen ? "is-mobile-open" : ""
        }`}
        role={mobileOpen ? "dialog" : undefined}
        aria-modal={mobileOpen ? true : undefined}
        aria-label={mobileOpen ? "Navigation" : undefined}
        inert={searchOpen ? true : undefined}
        aria-hidden={searchOpen ? true : undefined}
      >
        <div className="brand-row">
          <button type="button" className="brand" onClick={onNew}>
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
                  <span className="recent-copy">
                    <span>{research.title}</span>
                  </span>
                  {research.status === "running" && (
                    <Loader2
                      size={13}
                      className="recent-running spin"
                      aria-label="Research running"
                    />
                  )}
                </button>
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
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const searchDialogRef = useRef<HTMLElement>(null);
  const searchReturnFocusRef = useRef<HTMLElement | null>(null);
  const searchOpenRef = useRef(false);
  const mobileNavOpenRef = useRef(false);
  const [searchIndex, setSearchIndex] = useState(0);

  useEffect(() => {
    mobileNavOpenRef.current = mobileNavOpen;
  }, [mobileNavOpen]);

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
              parsed.map((research) => {
                const storedTitle = String(research.title || "").trim();
                const wasAutoTruncated =
                  Boolean(research.query) &&
                  /(?:…|\.\.\.)$/.test(storedTitle) &&
                  research.query.length > storedTitle.length;
                return {
                  ...research,
                  title: wasAutoTruncated ? research.query : storedTitle,
                  updatedAt:
                    Number(research.updatedAt) ||
                    Number(research.createdAt) ||
                    Date.now(),
                  passesCompleted: research.passesCompleted ?? 0,
                  attachments: research.attachments ?? [],
                };
              }),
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
    return () => {
      controllers.forEach(({ controller }) => controller.abort());
      controllers.clear();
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
        const savedModelId = window.localStorage.getItem("aristo-model-v1");
        const preferredModel =
          data.models.find((candidate) => candidate.id === savedModelId) ??
          data.models.find((candidate) =>
            candidate.name.startsWith("qwen3.6-27b-iq3m"),
          ) ??
          data.models[0];
        setModels(data.models);
        setModel((current) =>
          data.models?.some((candidate) => candidate.id === current)
            ? current
            : (preferredModel?.id ?? ""),
        );
        setOllamaState("connected");
        reconcileResearchModels(data.models);
        setToast(
          `${data.models.length} local model${data.models.length === 1 ? "" : "s"} found`,
        );
      } else {
        setModels([]);
        setModel("");
        setOllamaState("offline");
        reconcileResearchModels([]);
      }
    } catch {
      setModels([]);
      setModel("");
      setOllamaState("offline");
      reconcileResearchModels([]);
    }
  }

  useEffect(() => {
    if (!model) return;
    try {
      window.localStorage.setItem("aristo-model-v1", model);
    } catch {
      // Model selection persistence is optional.
    }
  }, [model]);

  function modelForResearch(
    research: Pick<ResearchRecord, "model" | "backendId">,
    availableModels = models,
  ) {
    return (
      availableModels.find(
        (candidate) =>
          candidate.name === research.model &&
          candidate.backendId === research.backendId,
      ) ?? availableModels.find((candidate) => candidate.name === research.model)
    );
  }

  function reconcileResearchModels(availableModels: LocalModel[]) {
    setResearches((current) => {
      let changed = false;
      const next = current.map((research) => {
        const availableModel = modelForResearch(research, availableModels);
        if (availableModel && research.backendId !== availableModel.backendId) {
          changed = true;
          return { ...research, backendId: availableModel.backendId };
        }
        if (
          research.status !== "running" ||
          controllersRef.current.has(research.id) ||
          availableModel
        ) {
          return research;
        }
        changed = true;
        return {
          ...research,
          status: "paused" as ResearchStatus,
          updatedAt: Date.now(),
          logs: appendResearchLog(
            research.logs,
            {
              id: `${research.id}-interrupted-${Date.now()}`,
              time: nowLabel(),
              title: "Research waiting for its local model",
              detail:
                "The session was paused safely because its Ollama model is not currently available.",
              state: "pending",
            },
            "pending",
          ),
        };
      });
      return changed ? next : current;
    });
  }

  function openSearch() {
    if (searchOpenRef.current) {
      searchDialogRef.current?.querySelector<HTMLElement>("input")?.focus();
      return;
    }
    const openingFromMobileNav = mobileNavOpenRef.current;
    searchReturnFocusRef.current = openingFromMobileNav
      ? document.querySelector<HTMLElement>(
          '.mobile-header [aria-controls="aristo-sidebar"]',
        )
      : (document.activeElement as HTMLElement | null);
    searchOpenRef.current = true;
    const showSearch = () => {
      setSearchIndex(0);
      setSearchOpen(true);
    };
    if (openingFromMobileNav) {
      setMobileNavOpen(false);
      window.requestAnimationFrame(showSearch);
    } else {
      showSearch();
    }
  }

  function closeSearch() {
    if (!searchOpenRef.current) return;
    searchOpenRef.current = false;
    setSearchOpen(false);
    const returnTarget = searchReturnFocusRef.current;
    searchReturnFocusRef.current = null;
    window.setTimeout(() => {
      if (returnTarget?.isConnected) returnTarget.focus();
    }, 0);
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

  async function executeResearch(
    research: ResearchRecord,
    contextFiles: Attachment[] = research.attachments ?? [],
  ) {
    controllersRef.current.get(research.id)?.controller.abort();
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

        const requestedPass = passNumber + 1;
        const passStartedAt = Date.now();
        updateResearch(research.id, (current) => ({
          ...current,
          logs: appendResearchLog(current.logs, {
              id: `${research.id}-${attemptId}-pass-${requestedPass}-active`,
              time: nowLabel(),
              title:
                requestedPass === 1
                  ? "Building the first evidence-led brief"
                  : `Strengthening the brief · pass ${requestedPass}`,
              detail:
                requestedPass === 1
                  ? "The selected local model is turning the full question and attached context into a structured research brief. It is separating factual claims from interpretation, looking for contradictions, and making uncertainty explicit. The response is being organized around findings, evidence, limitations, and next actions. Aristo will preserve the completed pass before any further refinement begins."
                  : "The saved draft is being reviewed as a checkpoint, not restarted from scratch. This pass is tightening weak claims, removing repetition, checking internal consistency, and improving the section structure for the chosen output. Token counts and GPU residency will be recorded when the model responds. The newest complete draft will replace the checkpoint only after the request succeeds.",
              state: "active",
            }),
        }));
        const response = await fetch("/api/ollama", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            topic: research.query,
            model: research.model,
            backendId: research.backendId,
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
          gpu?: {
            percent: number | null;
            fullyLoaded: boolean | null;
            backendLabel: string;
            vramBytes?: number;
            sizeBytes?: number;
            checked?: boolean;
          };
        };

        if (!response.ok || !data.content) {
          throw new Error(
            data.error || "The local model returned an empty result.",
          );
        }
        if (!isCurrentAttempt() || controller.signal.aborted) return;

        draft = data.content;
        passNumber += 1;
        inputTokens += data.promptTokens ?? 0;
        outputTokens += data.outputTokens ?? 0;
        const finished =
          durationLimit === 0 ||
          (deadline !== null && Date.now() >= deadline);
        const passSeconds = Math.max(
          1,
          Math.round((Date.now() - passStartedAt) / 1000),
        );
        const words = draft.trim().split(/\s+/).filter(Boolean).length;
        const gpuDetail = data.gpu?.checked
          ? data.gpu.fullyLoaded
            ? `The model is fully resident on the GPU (${data.gpu.percent ?? 100}% of model memory).`
            : `Ollama reported ${data.gpu.percent ?? 0}% GPU residency; the model may be partially offloaded.`
          : "GPU residency could not be verified for this pass.";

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
          logs: appendResearchLog(current.logs, {
              id: `${research.id}-${attemptId}-pass-${passNumber}-complete`,
              time: nowLabel(),
              title: finished
                ? "Research brief completed"
                : `Research pass ${passNumber} completed`,
              detail: finished
                ? `The final checkpoint contains ${words.toLocaleString()} words and was produced in ${passSeconds} seconds for this pass. ${gpuDetail} The structured brief is ready to inspect and export as ${research.output}.`
                : `A ${words.toLocaleString()}-word checkpoint was saved after ${passSeconds} seconds. ${gpuDetail} Aristo will use this complete draft as the starting point for the next pass until the ${research.duration.toLowerCase()} research window ends.`,
              state: "done",
            }),
        }));

        if (finished) {
          setToast("Research completed");
          return;
        }

        await new Promise((resolve) => window.setTimeout(resolve, 650));
      }

      if (controller.signal.aborted || !isCurrentAttempt()) return;
      updateResearch(research.id, (current) => ({
        ...current,
        status: "completed",
        progress: 100,
        updatedAt: Date.now(),
        result: draft || current.result,
        logs: appendResearchLog(current.logs, {
            id: `${research.id}-${attemptId}-deadline`,
            time: nowLabel(),
            title: "Research window completed",
            detail: `The ${research.duration.toLowerCase()} session reached its target and the latest draft was preserved.`,
            state: "done",
          }),
      }));
      setToast("Research completed");
    } catch (error) {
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
        logs: appendResearchLog(current.logs, {
            id: `${research.id}-${attemptId}-error`,
            time: nowLabel(),
            title: "Local model interrupted",
            detail: message,
            state: "error",
          }, "error"),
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
    reconcileResearchModels(models);
    for (const research of researches) {
      const availableModel = modelForResearch(research, models);
      if (
        research.status === "running" &&
        availableModel &&
        !controllersRef.current.has(research.id)
      ) {
        void executeResearch({
          ...research,
          backendId: availableModel.backendId,
        });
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

    const localModel =
      models.find((candidate) => candidate.id === selectedModel) ??
      models.find((candidate) => candidate.name === selectedModel);
    if (!localModel) {
      setToast("The selected Ollama model is no longer available");
      void refreshModels();
      return;
    }

    const id = crypto.randomUUID();
    const startedAt = Date.now();
    const durationMs = DURATION_MS[selectedDuration];
    const research: ResearchRecord = {
      id,
      title: topic,
      query: topic,
      status: "running",
      model: localModel.name,
      backendId: localModel.backendId,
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
          detail: `${localModel.name} on ${localModel.backendLabel} is preparing the first checkpoint for the selected ${selectedDuration.toLowerCase()} research window. The complete question and every attached text file are being sent to the local model as bounded context. Aristo will record token counts, request timing, and GPU residency when the pass finishes. A draft is saved only after Ollama returns a complete response.`,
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
        logs: appendResearchLog(current.logs, {
            id: `${current.id}-pause-${now}`,
            time: nowLabel(),
            title: "Research paused",
            detail:
              "The latest completed draft and remaining time were saved on this device.",
            state: "pending",
          }, "pending"),
      };
    });
    setToast("Research paused");
  }

  function stopResearch(research: ResearchRecord) {
    controllersRef.current.get(research.id)?.controller.abort();
    controllersRef.current.delete(research.id);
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
        logs: appendResearchLog(current.logs, {
            id: `${current.id}-stop-${now}`,
            time: nowLabel(),
            title: "Research stopped",
            detail: "No further model work will run unless this research is resumed.",
            state: "pending",
          }, "pending"),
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
      logs: appendResearchLog(research.logs, {
          id: `${research.id}-resume-${Date.now()}`,
          time: nowLabel(),
          title: "Research resumed",
          detail: "The local model is rebuilding context from the saved checkpoint.",
          state: "active",
        }),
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
    setResearches((current) =>
      current.filter((candidate) => candidate.id !== research.id),
    );
    if (activeResearchId === research.id) setActiveResearchId(null);
    setToast("Research deleted");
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

  async function exportResearch(
    research: ResearchRecord,
    mode: "download" | "open" = "download",
  ) {
    if (!research.result) return;
    setExportingId(research.id);
    const previewWindow =
      mode === "open" && research.output === "PDF"
        ? window.open("about:blank", "_blank")
        : null;

    try {
      if (previewWindow) {
        previewWindow.document.title = "Preparing Aristo research…";
        previewWindow.document.body.textContent = "Preparing research brief…";
        previewWindow.document.body.style.fontFamily = "Times New Roman, serif";
        previewWindow.document.body.style.padding = "32px";
      }

      const artifact = await createResearchArtifact({
        title: research.title,
        query: research.query,
        content: research.result,
        format: research.output,
        model: `${research.model}${
          research.backendId ? ` · ${research.backendId}` : ""
        }`,
        duration: research.duration,
        createdAt: research.createdAt,
        elapsedSeconds: research.elapsedSeconds,
      });

      if (mode === "open" && research.output === "PDF") {
        const url = URL.createObjectURL(artifact.blob);
        if (previewWindow) {
          previewWindow.location.replace(url);
        } else {
          window.open(url, "_blank", "noopener,noreferrer");
        }
        window.setTimeout(() => URL.revokeObjectURL(url), 120_000);
        setToast("PDF opened");
      } else {
        downloadBlob(artifact.blob, artifact.filename);
        setToast(`${research.output} downloaded`);
      }
    } catch {
      previewWindow?.close();
      setToast("This export could not be created");
    } finally {
      setExportingId(null);
    }
  }

  function renderWelcome() {
    return (
      <section className="welcome-view">
        <div className="welcome-center">
          <h1>
            Welcome, I am Aristo.
            <br />
            <em>Let&apos;s research.</em>
          </h1>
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
            {research.title.trim() !== research.query.trim() && (
              <p className="research-question">{research.query}</p>
            )}

            {research.status !== "completed" && (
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
            )}

            {research.status === "completed" ? (
              <CompletedActivity logs={research.logs} />
            ) : (
              <section
                className="live-work"
                aria-label="Live research activity"
              >
                <div className="activity-header">
                  <span>Research activity</span>
                  {research.status === "running" && (
                    <span className="live-indicator">
                      <span /> Live
                    </span>
                  )}
                </div>
                <ActivityEntries logs={research.logs} />
              </section>
            )}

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

            {research.status === "completed" && research.result && (
              <section className="completion-summary" aria-label="Completed research">
                <p className="worked-for">
                  Worked for {formatWorkedFor(research.elapsedSeconds)}
                </p>
                <p className="completion-copy">
                  Aristo completed {research.passesCompleted ?? 1} local model
                  {(research.passesCompleted ?? 1) === 1 ? " pass" : " passes"},
                  preserved the final brief, and prepared the selected document.
                </p>
                <div className="artifact-row">
                  <span className="artifact-icon">
                    <FileText size={18} aria-hidden="true" />
                  </span>
                  <span className="artifact-copy">
                    <strong>
                      {createResearchFilename(research.title, research.output)}
                    </strong>
                    <small>
                      {research.output} · {formatTokens(
                        research.inputTokens + research.outputTokens,
                      )} tokens · stored locally
                    </small>
                  </span>
                  <span className="artifact-actions">
                    {research.output === "PDF" && (
                      <button
                        type="button"
                        className="soft-button"
                        onClick={() => void exportResearch(research, "open")}
                        disabled={exportingId === research.id}
                      >
                        Open
                      </button>
                    )}
                    <button
                      type="button"
                      className="soft-button"
                      onClick={() => void exportResearch(research)}
                      disabled={exportingId === research.id}
                    >
                      <Download size={14} aria-hidden="true" /> Download
                    </button>
                  </span>
                </div>
              </section>
            )}

            {research.status === "completed" && research.result && (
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
                          models.find(
                            (candidate) =>
                              candidate.name === research.model &&
                              candidate.backendId === research.backendId,
                          )?.id ?? model,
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
                  <td>
                    {formatRelativeTime(
                      research.updatedAt,
                      research.status,
                      relativeNow,
                    )}
                  </td>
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
            <div className="metric-icon"><History size={18} aria-hidden="true" /></div>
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
        searchOpen={searchOpen}
        researches={researches}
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
        onRefreshModels={() => void refreshModels()}
      />

      <main
        className="main-area"
        inert={mobileNavOpen || searchOpen ? true : undefined}
        aria-hidden={mobileNavOpen || searchOpen ? true : undefined}
      >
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
