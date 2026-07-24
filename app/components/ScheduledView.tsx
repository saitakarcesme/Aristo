"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { createPortal } from "react-dom";
import {
  ArrowUp,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Code2,
  Film,
  History,
  Mail,
  MapPin,
  Mic,
  Pencil,
  Play,
  Plus,
  Square,
  Trash2,
  X,
} from "lucide-react";
import { useFocusTrap } from "../hooks/use-focus-trap";
import { computeNextRun } from "../lib/workspace-types";
import type {
  NewScheduledTask,
  Project,
  ScheduledRun,
  ScheduledTask,
  ScheduledTaskChanges,
  TaskSchedule,
  WeeklyDay,
} from "../lib/workspace-types";

export type ScheduledTaskInput = Omit<NewScheduledTask, "id">;

export type ScheduledModelOption = {
  id: string;
  label: string;
};

export type ScheduledViewProps = {
  tasks: ScheduledTask[];
  runs: ScheduledRun[];
  projects?: Array<Pick<Project, "id" | "name">>;
  models?: ScheduledModelOption[];
  timeZones?: string[];
  runningTaskIds?: readonly string[];
  onCreateTask: (task: ScheduledTaskInput) => unknown;
  onUpdateTask: (taskId: string, changes: ScheduledTaskChanges) => unknown;
  onDeleteTask: (taskId: string) => unknown;
  onToggleTask: (taskId: string) => unknown;
  onRunTaskNow: (taskId: string) => unknown;
  onOpenConversation?: (conversationId: string) => void;
};

type TaskFilter = "all" | "active";

type TaskDraft = {
  title: string;
  prompt: string;
  kind: TaskSchedule["kind"];
  date: string;
  at: string;
  day: WeeklyDay;
  timeZone: string;
  enabled: boolean;
  model: string;
  projectId: string;
};

type TaskPrefill = {
  title?: string;
  prompt: string;
};

const WEEKDAYS: Array<{ value: WeeklyDay; label: string }> = [
  { value: 1, label: "Monday" },
  { value: 2, label: "Tuesday" },
  { value: 3, label: "Wednesday" },
  { value: 4, label: "Thursday" },
  { value: 5, label: "Friday" },
  { value: 6, label: "Saturday" },
  { value: 0, label: "Sunday" },
];

const SCHEDULE_SUGGESTIONS = [
  {
    id: "daily-brief",
    title: "Daily brief",
    description: "Start each day with a focused briefing prompt",
    prompt:
      "Give me a concise daily briefing with my priorities, important follow-ups, and a short plan for the day.",
    icon: Clock3,
  },
  {
    id: "email-monitor",
    title: "Email monitor",
    description: "Create a reminder to review important email updates",
    prompt:
      "Remind me to review important email updates and summarize any email text I paste into CheapLCL.",
    icon: Mail,
  },
  {
    id: "warsaw-events",
    title: "Warsaw tech, chess, and photo events",
    description: "Plan a recurring prompt for events that interest you",
    prompt:
      "Help me look for upcoming technology, chess, and photography events in Warsaw, and organize the results by date.",
    icon: MapPin,
  },
  {
    id: "movie-inspiration",
    title: "Movies for script inspiration",
    description: "Get a fresh set of screenplay references",
    prompt:
      "Recommend movies that could inspire a screenplay, with one sentence about the storytelling technique to study in each.",
    icon: Film,
  },
  {
    id: "coding-drills",
    title: "Java and SFML coding drills",
    description: "Build a repeatable practice routine",
    prompt:
      "Give me one focused Java or SFML coding drill, including the goal, constraints, and a way to verify the result.",
    icon: Code2,
  },
] as const;

type SpeechRecognitionEventLike = {
  results: ArrayLike<ArrayLike<{ transcript?: string }>>;
};

type SpeechRecognitionLike = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  start: () => void;
  stop: () => void;
};

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

const FALLBACK_TIME_ZONES = [
  "UTC",
  "Europe/Warsaw",
  "Europe/Istanbul",
  "Europe/London",
  "America/New_York",
  "America/Los_Angeles",
  "Asia/Tokyo",
];

function localTimeZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

function dateInputValue(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function todayDate() {
  return dateInputValue(new Date());
}

function defaultDate() {
  return dateInputValue(new Date(Date.now() + 24 * 60 * 60 * 1_000));
}

function emptyDraft(timeZone: string): TaskDraft {
  return {
    title: "",
    prompt: "",
    kind: "daily",
    date: defaultDate(),
    at: "09:00",
    day: 1,
    timeZone,
    enabled: true,
    model: "",
    projectId: "",
  };
}

function draftForTask(task: ScheduledTask): TaskDraft {
  return {
    title: task.title,
    prompt: task.prompt,
    kind: task.schedule.kind,
    date: task.schedule.kind === "once" ? task.schedule.date : defaultDate(),
    at: task.schedule.at,
    day: task.schedule.kind === "weekly" ? task.schedule.day : 1,
    timeZone: task.schedule.timeZone,
    enabled: task.enabled,
    model: task.model ?? "",
    projectId: task.projectId ?? "",
  };
}

function scheduleForDraft(draft: TaskDraft): TaskSchedule {
  if (draft.kind === "once") {
    return {
      kind: "once",
      date: draft.date,
      at: draft.at,
      timeZone: draft.timeZone,
    };
  }
  if (draft.kind === "weekly") {
    return {
      kind: "weekly",
      day: draft.day,
      at: draft.at,
      timeZone: draft.timeZone,
    };
  }
  return {
    kind: "daily",
    at: draft.at,
    timeZone: draft.timeZone,
  };
}

function scheduleLabel(schedule: TaskSchedule) {
  if (schedule.kind === "once") {
    return `Once · ${schedule.date} at ${schedule.at}`;
  }
  if (schedule.kind === "weekly") {
    const day =
      WEEKDAYS.find((candidate) => candidate.value === schedule.day)?.label ??
      "Weekly";
    return `${day} · ${schedule.at}`;
  }
  return `Every day · ${schedule.at}`;
}

function formatTimestamp(value: number | undefined, timeZone?: string) {
  if (value === undefined) return "Not scheduled";
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone,
    }).format(new Date(value));
  } catch {
    return new Date(value).toLocaleString();
  }
}

function actionError(error: unknown) {
  return error instanceof Error ? error.message : "The action could not be completed.";
}

function titleFromPrompt(prompt: string) {
  const normalized = prompt.trim().replace(/\s+/g, " ");
  if (normalized.length <= 52) return normalized;
  return `${normalized.slice(0, 49).trimEnd()}…`;
}

function speechRecognitionConstructor() {
  if (typeof window === "undefined") return undefined;
  const voiceWindow = window as Window & {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return (
    voiceWindow.SpeechRecognition ?? voiceWindow.webkitSpeechRecognition
  );
}

export function ScheduledView({
  tasks,
  runs,
  projects = [],
  models = [],
  timeZones,
  runningTaskIds = [],
  onCreateTask,
  onUpdateTask,
  onDeleteTask,
  onToggleTask,
  onRunTaskNow,
  onOpenConversation,
}: ScheduledViewProps) {
  const resolvedTimeZones = useMemo(
    () =>
      Array.from(
        new Set([localTimeZone(), ...(timeZones ?? FALLBACK_TIME_ZONES)]),
      ),
    [timeZones],
  );
  const [filter, setFilter] = useState<TaskFilter>("active");
  const [composerPrompt, setComposerPrompt] = useState("");
  const [listening, setListening] = useState(false);
  const [editingTask, setEditingTask] = useState<ScheduledTask | "new" | null>(
    null,
  );
  const [deleteTarget, setDeleteTarget] = useState<ScheduledTask | null>(null);
  const [draft, setDraft] = useState<TaskDraft>(() =>
    emptyDraft(resolvedTimeZones[0] ?? "UTC"),
  );
  const [saving, setSaving] = useState(false);
  const [pendingTaskIds, setPendingTaskIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [error, setError] = useState("");
  const dialogRef = useRef<HTMLDivElement>(null);
  const firstFieldRef = useRef<HTMLInputElement>(null);
  const restoreFocusRef = useRef<HTMLButtonElement>(null);
  const composerSubmitRef = useRef<HTMLButtonElement>(null);
  const speechRecognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const modalOpen = editingTask !== null || deleteTarget !== null;

  const closeModal = () => {
    if (saving) return;
    setEditingTask(null);
    setDeleteTarget(null);
    setError("");
  };

  useFocusTrap({
    active: modalOpen,
    containerRef: dialogRef,
    initialFocusRef: editingTask ? firstFieldRef : undefined,
    restoreFocusRef,
    inertSelector: ".cheaplcl-shell",
    onEscape: closeModal,
  });

  useEffect(
    () => () => {
      const recognition = speechRecognitionRef.current;
      if (!recognition) return;
      recognition.onend = null;
      recognition.onerror = null;
      recognition.onresult = null;
      recognition.stop();
      speechRecognitionRef.current = null;
    },
    [],
  );

  const filteredTasks = tasks.filter((task) => {
    if (filter === "active") return task.enabled;
    return true;
  });
  const sortedRuns = [...runs].sort(
    (left, right) => right.updatedAt - left.updatedAt,
  );
  const taskNames = new Map(tasks.map((task) => [task.id, task.title]));

  const rememberTrigger = (button: HTMLButtonElement) => {
    restoreFocusRef.current = button;
  };

  const openCreate = (
    button: HTMLButtonElement,
    prefill?: TaskPrefill,
  ) => {
    speechRecognitionRef.current?.stop();
    rememberTrigger(button);
    setDraft({
      ...emptyDraft(resolvedTimeZones[0] ?? "UTC"),
      ...(prefill
        ? {
            title: prefill.title ?? titleFromPrompt(prefill.prompt),
            prompt: prefill.prompt,
          }
        : {}),
    });
    setError("");
    setEditingTask("new");
  };

  const openComposerDraft = () => {
    const prompt = composerPrompt.trim();
    const trigger = composerSubmitRef.current;
    if (!prompt || !trigger) return;
    openCreate(trigger, { prompt });
  };

  const submitComposer = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    openComposerDraft();
  };

  const handleComposerKeyDown = (
    event: KeyboardEvent<HTMLTextAreaElement>,
  ) => {
    if (
      event.key !== "Enter" ||
      event.shiftKey ||
      event.nativeEvent.isComposing
    ) {
      return;
    }
    event.preventDefault();
    openComposerDraft();
  };

  const toggleDictation = () => {
    if (listening) {
      speechRecognitionRef.current?.stop();
      return;
    }

    const Recognition = speechRecognitionConstructor();
    if (!Recognition) {
      setError("Voice input is not supported by this browser.");
      return;
    }

    const recognition = new Recognition();
    recognition.lang = navigator.language || "en-US";
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      const result = event.results[event.results.length - 1];
      const transcript = result?.[0]?.transcript?.trim();
      if (!transcript) return;
      setComposerPrompt((current) =>
        [current.trim(), transcript].filter(Boolean).join(" "),
      );
    };
    recognition.onerror = () => {
      setError("Voice input could not start. Check the microphone permission.");
      setListening(false);
    };
    recognition.onend = () => {
      speechRecognitionRef.current = null;
      setListening(false);
    };
    speechRecognitionRef.current = recognition;
    setError("");
    try {
      recognition.start();
      setListening(true);
    } catch (caught) {
      speechRecognitionRef.current = null;
      setListening(false);
      setError(actionError(caught));
    }
  };

  const openEdit = (button: HTMLButtonElement, task: ScheduledTask) => {
    rememberTrigger(button);
    setDraft(draftForTask(task));
    setError("");
    setEditingTask(task);
  };

  const openDelete = (button: HTMLButtonElement, task: ScheduledTask) => {
    rememberTrigger(button);
    setError("");
    setDeleteTarget(task);
  };

  const submitTask = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const title = draft.title.trim();
    const prompt = draft.prompt.trim();
    if (!title || !prompt) {
      setError("Add both a task name and instructions.");
      return;
    }

    const schedule = scheduleForDraft(draft);
    if (
      draft.enabled &&
      schedule.kind === "once" &&
      computeNextRun(schedule, Date.now()) === undefined
    ) {
      setError("Choose a future date and time for an active one-time task.");
      return;
    }

    const input: ScheduledTaskInput = {
      title,
      prompt,
      schedule,
      enabled: draft.enabled,
      model: draft.model || undefined,
      projectId: draft.projectId || undefined,
    };

    setSaving(true);
    setError("");
    try {
      if (editingTask === "new") {
        await onCreateTask(input);
        setComposerPrompt("");
      } else if (editingTask) {
        await onUpdateTask(editingTask.id, input);
      }
      setEditingTask(null);
    } catch (caught) {
      setError(actionError(caught));
    } finally {
      setSaving(false);
    }
  };

  const runTaskAction = async (
    taskId: string,
    action: () => unknown,
  ) => {
    setPendingTaskIds((current) => new Set(current).add(taskId));
    setError("");
    try {
      await action();
    } catch (caught) {
      setError(actionError(caught));
    } finally {
      setPendingTaskIds((current) => {
        const next = new Set(current);
        next.delete(taskId);
        return next;
      });
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    setError("");
    try {
      await onDeleteTask(deleteTarget.id);
      setDeleteTarget(null);
    } catch (caught) {
      setError(actionError(caught));
    } finally {
      setSaving(false);
    }
  };

  const editor =
    modalOpen && typeof document !== "undefined"
      ? createPortal(
          <div
            className="schedule-dialog-backdrop"
            role="presentation"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) closeModal();
            }}
          >
            <div
              ref={dialogRef}
              className="schedule-dialog"
              role="dialog"
              aria-modal="true"
              aria-labelledby="scheduled-dialog-title"
              tabIndex={-1}
            >
              {editingTask ? (
                <form onSubmit={submitTask}>
                  <header className="schedule-dialog__header">
                    <div>
                      <span className="sp-eyebrow">Scheduled task</span>
                      <h2 id="scheduled-dialog-title">
                        {editingTask === "new" ? "Create task" : "Edit task"}
                      </h2>
                    </div>
                    <button
                      type="button"
                      className="sp-icon-button"
                      aria-label="Close task editor"
                      onClick={closeModal}
                    >
                      <X size={19} />
                    </button>
                  </header>

                  <div className="scheduled-form">
                    <label>
                      <span>Name</span>
                      <input
                        ref={firstFieldRef}
                        value={draft.title}
                        maxLength={80}
                        placeholder="Morning briefing"
                        required
                        onChange={(event) =>
                          setDraft((current) => ({
                            ...current,
                            title: event.target.value,
                          }))
                        }
                      />
                    </label>
                    <label>
                      <span>Instructions</span>
                      <textarea
                        value={draft.prompt}
                        maxLength={8_000}
                        placeholder="Summarize the topics I should review today."
                        required
                        onChange={(event) =>
                          setDraft((current) => ({
                            ...current,
                            prompt: event.target.value,
                          }))
                        }
                      />
                    </label>

                    <fieldset className="scheduled-form__frequency">
                      <legend>Frequency</legend>
                      <div className="sp-segmented">
                        {(["once", "daily", "weekly"] as const).map((kind) => (
                          <button
                            type="button"
                            key={kind}
                            className={draft.kind === kind ? "is-active" : ""}
                            aria-pressed={draft.kind === kind}
                            onClick={() =>
                              setDraft((current) => ({ ...current, kind }))
                            }
                          >
                            {kind[0]?.toUpperCase()}
                            {kind.slice(1)}
                          </button>
                        ))}
                      </div>
                    </fieldset>

                    <div className="scheduled-form__row">
                      {draft.kind === "once" && (
                        <label>
                          <span>Date</span>
                          <input
                            type="date"
                            value={draft.date}
                            min={todayDate()}
                            required
                            onChange={(event) =>
                              setDraft((current) => ({
                                ...current,
                                date: event.target.value,
                              }))
                            }
                          />
                        </label>
                      )}
                      {draft.kind === "weekly" && (
                        <label>
                          <span>Day</span>
                          <select
                            value={draft.day}
                            onChange={(event) =>
                              setDraft((current) => ({
                                ...current,
                                day: Number(event.target.value) as WeeklyDay,
                              }))
                            }
                          >
                            {WEEKDAYS.map((day) => (
                              <option value={day.value} key={day.value}>
                                {day.label}
                              </option>
                            ))}
                          </select>
                        </label>
                      )}
                      <label>
                        <span>Time</span>
                        <input
                          type="time"
                          value={draft.at}
                          required
                          onChange={(event) =>
                            setDraft((current) => ({
                              ...current,
                              at: event.target.value,
                            }))
                          }
                        />
                      </label>
                    </div>

                    <label>
                      <span>Time zone</span>
                      <select
                        value={draft.timeZone}
                        onChange={(event) =>
                          setDraft((current) => ({
                            ...current,
                            timeZone: event.target.value,
                          }))
                        }
                      >
                        {resolvedTimeZones.map((timeZone) => (
                          <option value={timeZone} key={timeZone}>
                            {timeZone}
                          </option>
                        ))}
                      </select>
                    </label>

                    {(models.length > 0 || projects.length > 0) && (
                      <div className="scheduled-form__row">
                        {models.length > 0 && (
                          <label>
                            <span>Model</span>
                            <select
                              value={draft.model}
                              onChange={(event) =>
                                setDraft((current) => ({
                                  ...current,
                                  model: event.target.value,
                                }))
                              }
                            >
                              <option value="">Automatic</option>
                              {models.map((model) => (
                                <option value={model.id} key={model.id}>
                                  {model.label}
                                </option>
                              ))}
                            </select>
                          </label>
                        )}
                        {projects.length > 0 && (
                          <label>
                            <span>Project</span>
                            <select
                              value={draft.projectId}
                              onChange={(event) =>
                                setDraft((current) => ({
                                  ...current,
                                  projectId: event.target.value,
                                }))
                              }
                            >
                              <option value="">No project</option>
                              {projects.map((project) => (
                                <option value={project.id} key={project.id}>
                                  {project.name}
                                </option>
                              ))}
                            </select>
                          </label>
                        )}
                      </div>
                    )}

                    <label className="schedule-switch-row">
                      <span>
                        <strong>Active</strong>
                        <small>
                          Run automatically while CheapLCL is open.
                        </small>
                      </span>
                      <input
                        type="checkbox"
                        role="switch"
                        checked={draft.enabled}
                        onChange={(event) =>
                          setDraft((current) => ({
                            ...current,
                            enabled: event.target.checked,
                          }))
                        }
                      />
                    </label>
                  </div>

                  {error && (
                    <p className="schedule-form-error" role="alert">
                      {error}
                    </p>
                  )}

                  <footer className="schedule-dialog__actions">
                    <button
                      type="button"
                      className="sp-button secondary"
                      onClick={closeModal}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="sp-button primary"
                      disabled={saving}
                    >
                      {saving ? "Saving…" : "Save task"}
                    </button>
                  </footer>
                </form>
              ) : (
                <>
                  <header className="schedule-dialog__header">
                    <div>
                      <span className="sp-eyebrow">Delete task</span>
                      <h2 id="scheduled-dialog-title">
                        Delete “{deleteTarget?.title}”?
                      </h2>
                    </div>
                    <button
                      type="button"
                      className="sp-icon-button"
                      aria-label="Close delete confirmation"
                      onClick={closeModal}
                    >
                      <X size={19} />
                    </button>
                  </header>
                  <p className="schedule-dialog__copy">
                    Its schedule and run history will be removed from this
                    device. This cannot be undone.
                  </p>
                  {error && (
                    <p className="schedule-form-error" role="alert">
                      {error}
                    </p>
                  )}
                  <footer className="schedule-dialog__actions">
                    <button
                      type="button"
                      className="sp-button secondary"
                      onClick={closeModal}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      className="sp-button danger"
                      disabled={saving}
                      onClick={() => void confirmDelete()}
                    >
                      {saving ? "Deleting…" : "Delete"}
                    </button>
                  </footer>
                </>
              )}
            </div>
          </div>,
          document.body,
        )
      : null;

  return (
    <main id="main" className="sp-view scheduled-view">
      <div className="sp-view__inner">
        <header className="scheduled-live-header">
          <div>
            <h1>Scheduled</h1>
            <p>
              Create one-time or recurring prompts. They run while CheapLCL is
              open.
            </p>
          </div>
          <button
            type="button"
            className={`scheduled-filter-button${
              filter === "active" ? " is-active" : ""
            }`}
            aria-label={
              filter === "active"
                ? "Showing active scheduled tasks. Show all tasks"
                : "Showing all scheduled tasks. Show active tasks"
            }
            aria-pressed={filter === "active"}
            onClick={() =>
              setFilter((current) =>
                current === "active" ? "all" : "active",
              )
            }
          >
            <span aria-hidden="true" />
            {filter === "active" ? "Active" : "All"}
          </button>
        </header>

        <form
          className="scheduled-composer"
          aria-label="Create a scheduled task"
          onSubmit={submitComposer}
        >
          <button
            type="button"
            className="scheduled-composer__control"
            aria-label="Open the scheduled task editor"
            title="New task"
            onClick={(event) => openCreate(event.currentTarget)}
          >
            <Plus size={20} />
          </button>
          <textarea
            rows={1}
            maxLength={8_000}
            value={composerPrompt}
            aria-label="Schedule a task"
            placeholder="Schedule a task"
            onChange={(event) => setComposerPrompt(event.target.value)}
            onKeyDown={handleComposerKeyDown}
          />
          <button
            type="button"
            className={`scheduled-composer__control${
              listening ? " is-listening" : ""
            }`}
            aria-label={listening ? "Stop voice input" : "Start voice input"}
            aria-pressed={listening}
            title={listening ? "Stop voice input" : "Voice input"}
            onClick={toggleDictation}
          >
            {listening ? <Square size={15} /> : <Mic size={19} />}
          </button>
          <button
            ref={composerSubmitRef}
            type="submit"
            className="scheduled-composer__submit"
            aria-label="Continue scheduling this task"
            title="Continue"
            disabled={!composerPrompt.trim()}
          >
            <ArrowUp size={18} strokeWidth={2.3} />
          </button>
        </form>

        {error && !modalOpen && (
          <p className="sp-inline-error" role="alert">
            {error}
          </p>
        )}

        {tasks.length ? (
          <section
            className="scheduled-task-section"
            aria-labelledby="scheduled-tasks-title"
          >
            <div className="scheduled-task-section__heading">
              <h2 id="scheduled-tasks-title">Scheduled tasks</h2>
              <span aria-live="polite">
                {filteredTasks.length}{" "}
                {filteredTasks.length === 1 ? "task" : "tasks"}
              </span>
            </div>
            {filteredTasks.length ? (
              <div className="scheduled-list">
                {filteredTasks.map((task) => {
              const running =
                runningTaskIds.includes(task.id) ||
                pendingTaskIds.has(task.id);
              return (
                <article
                  className="scheduled-card"
                  key={task.id}
                  aria-busy={running}
                >
                  <div className="scheduled-card__icon" aria-hidden="true">
                    <CalendarClock size={20} />
                  </div>
                  <div className="scheduled-card__body">
                    <div className="scheduled-card__heading">
                      <div>
                        <h2>{task.title}</h2>
                        <p>{task.prompt}</p>
                      </div>
                      <label className="sp-switch compact">
                        <span className="sr-only">
                          {task.enabled ? "Disable" : "Enable"} {task.title}
                        </span>
                        <input
                          type="checkbox"
                          role="switch"
                          checked={task.enabled}
                          disabled={running}
                          onChange={() =>
                            void runTaskAction(task.id, () =>
                              onToggleTask(task.id),
                            )
                          }
                        />
                      </label>
                    </div>

                    <div className="scheduled-card__meta">
                      <span>
                        <Clock3 size={15} />
                        {scheduleLabel(task.schedule)}
                      </span>
                      <span>{task.schedule.timeZone}</span>
                      <span>
                        Next:{" "}
                        {task.enabled
                          ? formatTimestamp(
                              task.nextRunAt,
                              task.schedule.timeZone,
                            )
                          : "Paused"}
                      </span>
                    </div>

                    <div className="scheduled-card__actions">
                      <button
                        type="button"
                        className="sp-button subtle"
                        disabled={running}
                        onClick={() =>
                          void runTaskAction(task.id, () =>
                            onRunTaskNow(task.id),
                          )
                        }
                      >
                        <Play size={15} fill="currentColor" />
                        {running ? "Running…" : "Run now"}
                      </button>
                      <button
                        type="button"
                        className="sp-icon-button"
                        aria-label={`Edit ${task.title}`}
                        title="Edit"
                        disabled={running}
                        onClick={(event) =>
                          openEdit(event.currentTarget, task)
                        }
                      >
                        <Pencil size={17} />
                      </button>
                      <button
                        type="button"
                        className="sp-icon-button danger"
                        aria-label={`Delete ${task.title}`}
                        title="Delete"
                        disabled={running}
                        onClick={(event) =>
                          openDelete(event.currentTarget, task)
                        }
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
              </div>
            ) : (
              <div className="scheduled-filter-empty">
                <p>No active tasks.</p>
                <button type="button" onClick={() => setFilter("all")}>
                  Show all tasks
                </button>
              </div>
            )}
          </section>
        ) : (
          <section
            className="scheduled-suggestions"
            aria-label="Suggested scheduled tasks"
          >
            {SCHEDULE_SUGGESTIONS.map((suggestion) => {
              const SuggestionIcon = suggestion.icon;
              return (
                <button
                  type="button"
                  className="scheduled-suggestion"
                  key={suggestion.id}
                  onClick={(event) =>
                    openCreate(event.currentTarget, {
                      title: suggestion.title,
                      prompt: suggestion.prompt,
                    })
                  }
                >
                  <span
                    className="scheduled-suggestion__icon"
                    aria-hidden="true"
                  >
                    <SuggestionIcon size={19} />
                  </span>
                  <span className="scheduled-suggestion__copy">
                    <strong>{suggestion.title}</strong>
                    <small>{suggestion.description}</small>
                  </span>
                  <ChevronRight
                    className="scheduled-suggestion__arrow"
                    size={17}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </section>
        )}

        {sortedRuns.length > 0 && (
          <section className="run-history" aria-labelledby="run-history-title">
          <div className="schedule-section-heading">
            <div>
              <History size={18} />
              <h2 id="run-history-title">Run history</h2>
            </div>
            <span>{sortedRuns.length} recorded</span>
          </div>

            <div className="run-history__list">
              {sortedRuns.map((run) => (
                <article className="run-history__row" key={run.id}>
                  <span
                    className={`run-status-dot is-${run.status}`}
                    aria-hidden="true"
                  />
                  <div className="run-history__copy">
                    <strong>{taskNames.get(run.taskId) ?? "Deleted task"}</strong>
                    <span>{formatTimestamp(run.scheduledFor)}</span>
                    {run.error && <small>{run.error}</small>}
                  </div>
                  <span className={`run-status is-${run.status}`}>
                    {run.status === "succeeded" && <CheckCircle2 size={14} />}
                    {run.status}
                  </span>
                  {run.conversationId && onOpenConversation && (
                    <button
                      type="button"
                      className="sp-button link"
                      onClick={() => onOpenConversation(run.conversationId!)}
                    >
                      Open chat
                    </button>
                  )}
                </article>
              ))}
            </div>
          </section>
        )}
      </div>
      {editor}
    </main>
  );
}
