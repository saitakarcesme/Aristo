"use client";

import {
  ArrowUpRight,
  Clock3,
  Folder,
  FolderPlus,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import { createPortal } from "react-dom";
import { useFocusTrap } from "../hooks/use-focus-trap";
import type {
  NewProject,
  Project,
  ProjectChanges,
} from "../lib/workspace-types";

type CreateProjectInput = Omit<NewProject, "id">;
type ProjectFilter = "all" | "created";
type ProjectDialog =
  | { type: "create" }
  | { type: "edit"; project: Project }
  | { type: "delete"; project: Project };

export type ProjectsViewProps = {
  projects: Project[];
  hydrated?: boolean;
  storageError?: string;
  onAddProject: (input: CreateProjectInput) => string | void;
  onUpdateProject: (
    projectId: string,
    changes: ProjectChanges,
  ) => void;
  onDeleteProject: (projectId: string) => void;
  onOpenProject: (projectId: string) => void;
};

const PROJECT_FILTERS: ReadonlyArray<{
  id: ProjectFilter;
  label: string;
}> = [
  { id: "all", label: "All" },
  { id: "created", label: "Created by you" },
];

function normalizeProjectText(value: string) {
  return value
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replaceAll("ı", "i")
    .toLocaleLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function formatProjectDate(timestamp: number) {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(timestamp));
}

function projectHue(projectId: string) {
  let hash = 0;
  for (const character of projectId) {
    hash = (hash * 31 + character.charCodeAt(0)) % 360;
  }
  return hash;
}

export function ProjectsView({
  projects,
  hydrated = true,
  storageError = "",
  onAddProject,
  onUpdateProject,
  onDeleteProject,
  onOpenProject,
}: ProjectsViewProps) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<ProjectFilter>("all");
  const [dialog, setDialog] = useState<ProjectDialog | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [instructions, setInstructions] = useState("");
  const [memoryMode, setMemoryMode] = useState<"default" | "project-only">(
    "default",
  );
  const [memoryMenuOpen, setMemoryMenuOpen] = useState(false);
  const [formError, setFormError] = useState("");
  const dialogRef = useRef<HTMLDivElement>(null);
  const dialogTriggerRef = useRef<HTMLElement>(null);

  useFocusTrap({
    active: Boolean(dialog),
    containerRef: dialogRef,
    restoreFocusRef: dialogTriggerRef,
    inertSelector: ".cheapgpt-shell",
    onEscape: () => setDialog(null),
  });

  const visibleProjects = useMemo(() => {
    const normalizedQuery = normalizeProjectText(query);
    return [...projects]
      .filter((project) => {
        if (filter === "created") return !project.shared;
        return true;
      })
      .filter((project) => {
        if (!normalizedQuery) return true;
        return normalizeProjectText(
          `${project.name} ${project.description} ${project.instructions}`,
        ).includes(normalizedQuery);
      })
      .sort((left, right) => right.updatedAt - left.updatedAt);
  }, [filter, projects, query]);

  const prepareDialog = (
    nextDialog: ProjectDialog,
    target: HTMLElement,
  ) => {
    dialogTriggerRef.current = target;
    setFormError("");
    setMemoryMenuOpen(false);
    if (nextDialog.type === "edit") {
      setName(nextDialog.project.name);
      setDescription(nextDialog.project.description);
      setInstructions(nextDialog.project.instructions);
      setMemoryMode(nextDialog.project.memoryMode ?? "default");
    } else if (nextDialog.type === "create") {
      setName("");
      setDescription("");
      setInstructions("");
      setMemoryMode("default");
    }
    setDialog(nextDialog);
  };

  const openCreateDialog = (event: MouseEvent<HTMLButtonElement>) => {
    prepareDialog({ type: "create" }, event.currentTarget);
  };

  const openEditDialog = (
    project: Project,
    event: MouseEvent<HTMLButtonElement>,
  ) => {
    prepareDialog({ type: "edit", project }, event.currentTarget);
  };

  const openDeleteDialog = (
    project: Project,
    event: MouseEvent<HTMLButtonElement>,
  ) => {
    prepareDialog({ type: "delete", project }, event.currentTarget);
  };

  const submitProject = () => {
    if (!dialog || dialog.type === "delete") return;
    const normalizedName = name.replace(/\s+/g, " ").trim();
    if (!normalizedName) {
      setFormError("Enter a project name.");
      return;
    }
    const input = {
      name: normalizedName,
      description: description.trim(),
      instructions: instructions.trim(),
      memoryMode,
    };
    if (dialog.type === "create") {
      onAddProject(input);
    } else {
      onUpdateProject(dialog.project.id, input);
    }
    setDialog(null);
    setFormError("");
  };

  const confirmDelete = () => {
    if (dialog?.type !== "delete") return;
    onDeleteProject(dialog.project.id);
    setDialog(null);
  };

  const handleTabKeys = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const current = PROJECT_FILTERS.findIndex((item) => item.id === filter);
    const direction = event.key === "ArrowRight" ? 1 : -1;
    const next =
      (current + direction + PROJECT_FILTERS.length) %
      PROJECT_FILTERS.length;
    const nextFilter = PROJECT_FILTERS[next]?.id ?? "all";
    setFilter(nextFilter);
    event.currentTarget
      .querySelector<HTMLButtonElement>(
        `[data-project-filter="${nextFilter}"]`,
      )
      ?.focus();
  };

  return (
    <main id="main" className="workspace-view projects-view">
      <div className="workspace-view__inner">
        <header className="workspace-page-header">
          <div>
            <h1>Projects</h1>
          </div>
        </header>

        {storageError && (
          <p className="workspace-status workspace-status--error" role="alert">
            {storageError}
          </p>
        )}

        <div className="projects-primary-toolbar">
          <label className="workspace-search">
            <Search size={18} aria-hidden="true" />
            <span className="sr-only">Search projects</span>
            <input
              type="search"
              value={query}
              placeholder="Search projects"
              onChange={(event) => setQuery(event.target.value)}
            />
            {query && (
              <button
                type="button"
                aria-label="Clear project search"
                onClick={() => setQuery("")}
              >
                <X size={17} aria-hidden="true" />
              </button>
            )}
          </label>

          <button
            type="button"
            className="workspace-button workspace-button--primary"
            onClick={openCreateDialog}
          >
            <Plus size={18} aria-hidden="true" />
            <span>New</span>
          </button>
        </div>

        <div className="projects-secondary-toolbar">
          <div
            className="workspace-tabs"
            role="tablist"
            aria-label="Project filters"
            onKeyDown={handleTabKeys}
          >
            {PROJECT_FILTERS.map((item) => (
              <button
                type="button"
                role="tab"
                data-project-filter={item.id}
                aria-selected={filter === item.id}
                className={filter === item.id ? "is-active" : ""}
                key={item.id}
                onClick={() => setFilter(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <p className="workspace-result-count" aria-live="polite">
          {visibleProjects.length}{" "}
          {visibleProjects.length === 1 ? "project" : "projects"}
        </p>

        {!hydrated ? (
          <div className="workspace-empty" role="status">
            <span className="workspace-loading-dot" aria-hidden="true" />
            <p>Loading your projects…</p>
          </div>
        ) : visibleProjects.length ? (
          <div
            className="project-grid"
            role="tabpanel"
            aria-label={`${PROJECT_FILTERS.find((item) => item.id === filter)?.label ?? "All"} projects`}
          >
            {visibleProjects.map((project) => (
              <article
                className="project-card"
                key={project.id}
                style={
                  {
                    "--project-hue": projectHue(project.id),
                  } as CSSProperties
                }
              >
                <button
                  type="button"
                  className="project-card__open"
                  aria-label={`Open ${project.name}`}
                  onClick={() => onOpenProject(project.id)}
                >
                  <span className="project-card__icon" aria-hidden="true">
                    <Folder size={22} />
                  </span>
                  <span className="project-card__copy">
                    <strong>{project.name}</strong>
                    <span>
                      {project.description || "No description yet."}
                    </span>
                  </span>
                  <ArrowUpRight
                    className="project-card__arrow"
                    size={18}
                    aria-hidden="true"
                  />
                </button>
                <div className="project-card__footer">
                  <span>
                    <Clock3 size={14} aria-hidden="true" />
                    Updated {formatProjectDate(project.updatedAt)}
                  </span>
                  <div
                    className="project-card__actions"
                    role="group"
                    aria-label={`${project.name} actions`}
                  >
                    <button
                      type="button"
                      aria-label={`Edit ${project.name}`}
                      title="Edit project"
                      onClick={(event) => openEditDialog(project, event)}
                    >
                      <Pencil size={16} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="is-danger"
                      aria-label={`Delete ${project.name}`}
                      title="Delete project"
                      onClick={(event) => openDeleteDialog(project, event)}
                    >
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="workspace-empty">
            <FolderPlus size={31} aria-hidden="true" />
            <h2>{query ? "No projects found" : "Create your first project"}</h2>
            <p>
              {query
                ? "Try another search."
                : "Projects keep context and instructions close to your work."}
            </p>
            {!query && (
              <button
                type="button"
                className="workspace-button workspace-button--secondary"
                onClick={openCreateDialog}
              >
                <Plus size={17} aria-hidden="true" />
                New project
              </button>
            )}
          </div>
        )}
      </div>

      {dialog &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="workspace-dialog-backdrop"
            role="presentation"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setDialog(null);
            }}
          >
            <div
              ref={dialogRef}
              tabIndex={-1}
              className={`workspace-dialog workspace-dialog--project workspace-dialog--project-${dialog.type}`}
              role={dialog.type === "delete" ? "alertdialog" : "dialog"}
              aria-modal="true"
              aria-labelledby="project-dialog-title"
            >
              <div className="workspace-dialog__header">
                <h2 id="project-dialog-title">
                  {dialog.type === "create"
                    ? "Create project"
                    : dialog.type === "edit"
                      ? "Edit project"
                      : "Delete project?"}
                </h2>
                <button
                  type="button"
                  aria-label="Close"
                  onClick={() => setDialog(null)}
                >
                  <X size={19} aria-hidden="true" />
                </button>
              </div>

              {dialog.type === "delete" ? (
                <>
                  <p className="workspace-dialog__description">
                    “{dialog.project.name}” will be permanently removed.
                    Scheduled tasks will be detached from this project.
                  </p>
                  <div className="workspace-dialog__actions">
                    <button
                      type="button"
                      className="workspace-button workspace-button--secondary"
                      data-initial-focus
                      onClick={() => setDialog(null)}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      className="workspace-button workspace-button--danger"
                      onClick={confirmDelete}
                    >
                      Delete
                    </button>
                  </div>
                </>
              ) : dialog.type === "create" ? (
                <form
                  className="project-create-form"
                  onSubmit={(event) => {
                    event.preventDefault();
                    submitProject();
                  }}
                >
                  <div className="project-create-name-row">
                    <span
                      className="project-create-icon"
                      aria-hidden="true"
                    >
                      <Folder size={20} />
                    </span>
                    <label className="project-create-name">
                      <span className="sr-only">Project name</span>
                      <input
                        type="text"
                        value={name}
                        maxLength={80}
                        required
                        data-initial-focus
                        placeholder="Copenhagen Trip"
                        onChange={(event) => setName(event.target.value)}
                      />
                    </label>
                  </div>
                  <aside className="project-create-explainer">
                    Projects keep chats, files, and custom instructions in one
                    place. Use them for ongoing work, or just to keep things
                    tidy.
                  </aside>
                  {formError && (
                    <p className="workspace-dialog__error" role="alert">
                      {formError}
                    </p>
                  )}
                  <div className="workspace-dialog__actions project-create-actions">
                    <div className="project-memory-picker">
                      <button
                        type="button"
                        className="project-memory-control"
                        aria-haspopup="menu"
                        aria-expanded={memoryMenuOpen}
                        onClick={() => setMemoryMenuOpen((current) => !current)}
                      >
                        {memoryMode === "project-only"
                          ? "Project-only memory"
                          : "Default memory"}
                      </button>
                      {memoryMenuOpen && (
                        <div
                          className="project-memory-menu"
                          role="menu"
                          aria-label="Project memory"
                        >
                          <button
                            type="button"
                            role="menuitemradio"
                            aria-checked={memoryMode === "default"}
                            onClick={() => {
                              setMemoryMode("default");
                              setMemoryMenuOpen(false);
                            }}
                          >
                            <strong>Default memory</strong>
                            <span>Use enabled global skills in this project.</span>
                          </button>
                          <button
                            type="button"
                            role="menuitemradio"
                            aria-checked={memoryMode === "project-only"}
                            onClick={() => {
                              setMemoryMode("project-only");
                              setMemoryMenuOpen(false);
                            }}
                          >
                            <strong>Project-only memory</strong>
                            <span>Use only this project’s instructions and files.</span>
                          </button>
                        </div>
                      )}
                    </div>
                    <button
                      type="submit"
                      className="workspace-button workspace-button--primary"
                      disabled={!name.trim()}
                    >
                      Create project
                    </button>
                  </div>
                </form>
              ) : (
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    submitProject();
                  }}
                >
                  <label className="workspace-field">
                    <span>Name</span>
                    <input
                      type="text"
                      value={name}
                      maxLength={80}
                      required
                      data-initial-focus
                      placeholder="Project name"
                      onChange={(event) => setName(event.target.value)}
                    />
                  </label>
                  <label className="workspace-field">
                    <span>Description</span>
                    <input
                      type="text"
                      value={description}
                      maxLength={240}
                      placeholder="What is this project for?"
                      onChange={(event) => setDescription(event.target.value)}
                    />
                  </label>
                  <label className="workspace-field">
                    <span>Instructions</span>
                    <textarea
                      value={instructions}
                      rows={6}
                      maxLength={12_000}
                      placeholder="Tell CheapGPT how to help in this project…"
                      onChange={(event) => setInstructions(event.target.value)}
                    />
                  </label>
                  <label className="workspace-field">
                    <span>Memory</span>
                    <select
                      value={memoryMode}
                      onChange={(event) =>
                        setMemoryMode(
                          event.target.value === "project-only"
                            ? "project-only"
                            : "default",
                        )
                      }
                    >
                      <option value="default">Default memory</option>
                      <option value="project-only">Project-only memory</option>
                    </select>
                  </label>
                  {formError && (
                    <p className="workspace-dialog__error" role="alert">
                      {formError}
                    </p>
                  )}
                  <div className="workspace-dialog__actions">
                    <button
                      type="button"
                      className="workspace-button workspace-button--secondary"
                      onClick={() => setDialog(null)}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="workspace-button workspace-button--primary"
                    >
                      Save
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>,
          document.body,
        )}
    </main>
  );
}
