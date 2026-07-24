"use client";

import {
  Bot,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import { createPortal } from "react-dom";
import { useFocusTrap } from "../hooks/use-focus-trap";
import type {
  CustomGPT,
  CustomGPTChanges,
  NewCustomGPT,
} from "../lib/workspace-types";

type CreateCustomGPTInput = Omit<NewCustomGPT, "id">;
type GPTDialog =
  | { type: "create" }
  | { type: "edit"; customGpt: CustomGPT }
  | { type: "delete"; customGpt: CustomGPT };
type StarterDraft = { id: string; value: string };

function starterDraft(id: string, value = ""): StarterDraft {
  return { id, value };
}

export type GPTsViewProps = {
  customGpts: CustomGPT[];
  hydrated?: boolean;
  storageError?: string;
  onAddCustomGpt: (input: CreateCustomGPTInput) => string | void;
  onUpdateCustomGpt: (
    customGptId: string,
    changes: CustomGPTChanges,
  ) => void;
  onDeleteCustomGpt: (customGptId: string) => void;
  onToggleCustomGpt: (customGptId: string) => void;
  onUseCustomGpt?: (customGptId: string, starter?: string) => void;
};

function normalizeSearch(value: string) {
  return value
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replaceAll("Ä±", "i")
    .toLocaleLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return words
    .slice(0, 2)
    .map((word) => word[0]?.toLocaleUpperCase())
    .join("");
}

function cleanStarters(starters: string[]) {
  const seen = new Set<string>();
  return starters.flatMap((starter) => {
    const value = starter.replace(/\s+/g, " ").trim();
    const normalized = normalizeSearch(value);
    if (!value || seen.has(normalized)) return [];
    seen.add(normalized);
    return [value];
  });
}

export function GPTsView({
  customGpts,
  hydrated = true,
  storageError = "",
  onAddCustomGpt,
  onUpdateCustomGpt,
  onDeleteCustomGpt,
  onToggleCustomGpt,
  onUseCustomGpt,
}: GPTsViewProps) {
  const [query, setQuery] = useState("");
  const [dialog, setDialog] = useState<GPTDialog | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [instructions, setInstructions] = useState("");
  const [starters, setStarters] = useState<StarterDraft[]>(() => [
    starterDraft("starter-0"),
  ]);
  const [enabled, setEnabled] = useState(true);
  const [formError, setFormError] = useState("");
  const dialogRef = useRef<HTMLDivElement>(null);
  const dialogTriggerRef = useRef<HTMLElement>(null);
  const activeMenuRef = useRef<HTMLDivElement>(null);
  const menuTriggerRef = useRef<HTMLButtonElement>(null);
  const nextStarterIdRef = useRef(1);

  useFocusTrap({
    active: Boolean(dialog),
    containerRef: dialogRef,
    restoreFocusRef: dialogTriggerRef,
    inertSelector: ".cheaplcl-shell",
    onEscape: () => setDialog(null),
  });

  useEffect(() => {
    if (!openMenuId) return;
    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !activeMenuRef.current?.contains(event.target)
      ) {
        setOpenMenuId(null);
      }
    };
    document.addEventListener("pointerdown", closeOnOutsidePointer);
    return () =>
      document.removeEventListener("pointerdown", closeOnOutsidePointer);
  }, [openMenuId]);

  const visibleCustomGpts = useMemo(() => {
    const normalizedQuery = normalizeSearch(query);
    return [...customGpts]
      .filter((customGpt) => {
        if (!normalizedQuery) return true;
        return normalizeSearch(
          [
            customGpt.name,
            customGpt.description,
            customGpt.instructions,
            ...customGpt.conversationStarters,
          ].join(" "),
        ).includes(normalizedQuery);
      })
      .sort((left, right) => right.updatedAt - left.updatedAt);
  }, [customGpts, query]);

  const prepareDialog = (nextDialog: GPTDialog, target: HTMLElement) => {
    dialogTriggerRef.current = target;
    setOpenMenuId(null);
    setFormError("");
    if (nextDialog.type === "edit") {
      setName(nextDialog.customGpt.name);
      setDescription(nextDialog.customGpt.description);
      setInstructions(nextDialog.customGpt.instructions);
      setStarters(
        nextDialog.customGpt.conversationStarters.length
          ? nextDialog.customGpt.conversationStarters.map((starter, index) =>
              starterDraft(`starter-${index}`, starter),
            )
          : [starterDraft("starter-0")],
      );
      nextStarterIdRef.current = Math.max(
        1,
        nextDialog.customGpt.conversationStarters.length,
      );
      setEnabled(nextDialog.customGpt.enabled);
    } else if (nextDialog.type === "create") {
      setName("");
      setDescription("");
      setInstructions("");
      setStarters([starterDraft("starter-0")]);
      nextStarterIdRef.current = 1;
      setEnabled(true);
    }
    setDialog(nextDialog);
  };

  const openCreateDialog = (event: MouseEvent<HTMLButtonElement>) => {
    prepareDialog({ type: "create" }, event.currentTarget);
  };

  const submitCustomGpt = () => {
    if (!dialog || dialog.type === "delete") return;
    const normalizedName = name.replace(/\s+/g, " ").trim();
    const normalizedInstructions = instructions.trim();
    if (!normalizedName) {
      setFormError("Enter a GPT name.");
      return;
    }
    if (!normalizedInstructions) {
      setFormError("Add system instructions for this GPT.");
      return;
    }
    const input = {
      name: normalizedName,
      description: description.trim(),
      instructions: normalizedInstructions,
      conversationStarters: cleanStarters(
        starters.map((starter) => starter.value),
      ),
      enabled,
    };
    if (dialog.type === "create") {
      onAddCustomGpt(input);
    } else {
      onUpdateCustomGpt(dialog.customGpt.id, input);
    }
    setDialog(null);
  };

  const confirmDelete = () => {
    if (dialog?.type !== "delete") return;
    onDeleteCustomGpt(dialog.customGpt.id);
    setDialog(null);
  };

  const toggleMenu = (
    customGptId: string,
    event: MouseEvent<HTMLButtonElement>,
  ) => {
    if (openMenuId === customGptId) {
      setOpenMenuId(null);
      return;
    }
    menuTriggerRef.current = event.currentTarget;
    setOpenMenuId(customGptId);
    requestAnimationFrame(() => {
      activeMenuRef.current
        ?.querySelector<HTMLButtonElement>('[role="menuitem"]')
        ?.focus();
    });
  };

  const closeMenu = (restoreFocus = false) => {
    setOpenMenuId(null);
    if (restoreFocus) {
      requestAnimationFrame(() => menuTriggerRef.current?.focus());
    }
  };

  const handleMenuKeys = (event: KeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(
      event.currentTarget.querySelectorAll<HTMLButtonElement>(
        '[role="menuitem"]',
      ),
    );
    const currentIndex = items.indexOf(
      document.activeElement as HTMLButtonElement,
    );
    let nextIndex: number | null = null;
    if (event.key === "ArrowDown") {
      nextIndex = (currentIndex + 1) % items.length;
    } else if (event.key === "ArrowUp") {
      nextIndex = (currentIndex - 1 + items.length) % items.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = items.length - 1;
    } else if (event.key === "Escape") {
      event.preventDefault();
      closeMenu(true);
      return;
    } else if (event.key === "Tab") {
      closeMenu();
      return;
    }
    if (nextIndex === null || !items.length) return;
    event.preventDefault();
    items[nextIndex]?.focus();
  };

  const updateStarter = (starterId: string, value: string) => {
    setStarters((current) =>
      current.map((starter) =>
        starter.id === starterId ? { ...starter, value } : starter,
      ),
    );
  };

  const removeStarter = (starterId: string) => {
    setStarters((current) => {
      const next = current.filter((starter) => starter.id !== starterId);
      if (next.length) return next;
      const id = `starter-${nextStarterIdRef.current++}`;
      return [starterDraft(id)];
    });
  };

  return (
    <main id="main" className="workspace-view gpts-view">
      <div className="workspace-view__inner">
        <header className="workspace-page-header">
          <div>
            <h1>GPTs</h1>
            <p>
              Build reusable local assistants with their own instructions and
              conversation starters.
            </p>
          </div>
          <button
            type="button"
            className="workspace-button workspace-button--primary"
            onClick={openCreateDialog}
          >
            <Plus size={18} aria-hidden="true" />
            Create
          </button>
        </header>

        {storageError && (
          <p className="workspace-status workspace-status--error" role="alert">
            {storageError}
          </p>
        )}

        <div className="gpts-toolbar">
          <label className="workspace-search">
            <Search size={18} aria-hidden="true" />
            <span className="sr-only">Search GPTs</span>
            <input
              type="search"
              value={query}
              placeholder="Search GPTs"
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape" && query) {
                  event.preventDefault();
                  setQuery("");
                }
              }}
            />
            {query && (
              <button
                type="button"
                aria-label="Clear GPT search"
                onClick={() => setQuery("")}
              >
                <X size={17} aria-hidden="true" />
              </button>
            )}
          </label>
        </div>

        <p className="workspace-result-count" aria-live="polite">
          {visibleCustomGpts.length}{" "}
          {visibleCustomGpts.length === 1 ? "GPT" : "GPTs"}
        </p>

        {!hydrated ? (
          <div className="workspace-empty" role="status">
            <span className="workspace-loading-dot" aria-hidden="true" />
            <p>Loading your GPTs…</p>
          </div>
        ) : visibleCustomGpts.length ? (
          <div className="gpts-grid">
            {visibleCustomGpts.map((customGpt) => (
              <article className="gpt-card" key={customGpt.id}>
                <div className="gpt-card__top">
                  <span className="gpt-card__avatar" aria-hidden="true">
                    {initials(customGpt.name) || <Bot size={21} />}
                  </span>
                  <div
                    ref={
                      openMenuId === customGpt.id ? activeMenuRef : undefined
                    }
                    className="gpt-card__menu-root"
                  >
                    <button
                      type="button"
                      className="gpt-card__menu-trigger"
                      aria-label={`Actions for ${customGpt.name}`}
                      aria-haspopup="menu"
                      aria-expanded={openMenuId === customGpt.id}
                      onClick={(event) => toggleMenu(customGpt.id, event)}
                    >
                      <MoreHorizontal size={18} aria-hidden="true" />
                    </button>
                    {openMenuId === customGpt.id && (
                      <div
                        className="gpt-card__menu"
                        role="menu"
                        aria-label={`${customGpt.name} actions`}
                        onKeyDown={handleMenuKeys}
                      >
                        <button
                          type="button"
                          role="menuitem"
                          onClick={(event) =>
                            prepareDialog(
                              { type: "edit", customGpt },
                              event.currentTarget,
                            )
                          }
                        >
                          <Pencil size={15} aria-hidden="true" />
                          Edit
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          className="is-danger"
                          onClick={(event) =>
                            prepareDialog(
                              { type: "delete", customGpt },
                              event.currentTarget,
                            )
                          }
                        >
                          <Trash2 size={15} aria-hidden="true" />
                          Delete
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <div className="gpt-card__copy">
                  <h2>{customGpt.name}</h2>
                  <p>{customGpt.description || "No description yet."}</p>
                </div>

                {customGpt.conversationStarters.length ? (
                  <div
                    className="gpt-card__starters"
                    aria-label={`${customGpt.name} conversation starters`}
                  >
                    {customGpt.conversationStarters
                      .slice(0, 2)
                      .map((starter) => (
                        <button
                          type="button"
                          key={starter}
                          disabled={!customGpt.enabled}
                          onClick={() =>
                            onUseCustomGpt?.(customGpt.id, starter)
                          }
                        >
                          <MessageCircle size={14} aria-hidden="true" />
                          <span>{starter}</span>
                        </button>
                      ))}
                  </div>
                ) : (
                  <p className="gpt-card__no-starters">
                    Add conversation starters when you edit this GPT.
                  </p>
                )}

                <div className="gpt-card__footer">
                  <label className="gpt-card__switch">
                    <input
                      type="checkbox"
                      checked={customGpt.enabled}
                      onChange={() => onToggleCustomGpt(customGpt.id)}
                    />
                    <span>
                      {customGpt.enabled ? "Enabled" : "Disabled"}
                    </span>
                  </label>
                  <button
                    type="button"
                    className="workspace-button workspace-button--secondary"
                    disabled={!customGpt.enabled}
                    onClick={() => onUseCustomGpt?.(customGpt.id)}
                  >
                    Use GPT
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="workspace-empty">
            <Bot size={32} aria-hidden="true" />
            <h2>{query ? "No GPTs found" : "Create your first GPT"}</h2>
            <p>
              {query
                ? "Try another name, description, or instruction."
                : "Give a local assistant a purpose, behavior, and a few useful ways to begin."}
            </p>
            {!query && (
              <button
                type="button"
                className="workspace-button workspace-button--secondary"
                onClick={openCreateDialog}
              >
                <Plus size={17} aria-hidden="true" />
                Create GPT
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
              className={`workspace-dialog workspace-dialog--gpt workspace-dialog--gpt-${dialog.type}`}
              role={dialog.type === "delete" ? "alertdialog" : "dialog"}
              aria-modal="true"
              aria-labelledby="gpt-dialog-title"
              aria-describedby={
                dialog.type === "delete"
                  ? "gpt-delete-description"
                  : undefined
              }
            >
              <div className="workspace-dialog__header">
                <h2 id="gpt-dialog-title">
                  {dialog.type === "create"
                    ? "Create GPT"
                    : dialog.type === "edit"
                      ? "Edit GPT"
                      : "Delete GPT?"}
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
                  <p
                    id="gpt-delete-description"
                    className="workspace-dialog__description"
                  >
                    “{dialog.customGpt.name}” and its custom instructions
                    will be permanently removed from this device.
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
              ) : (
                <form
                  className="gpt-form"
                  onSubmit={(event) => {
                    event.preventDefault();
                    submitCustomGpt();
                  }}
                >
                  <label>
                    <span>Name</span>
                    <input
                      type="text"
                      value={name}
                      maxLength={80}
                      required
                      data-initial-focus
                      placeholder="Research partner"
                      onChange={(event) => setName(event.target.value)}
                    />
                  </label>
                  <label>
                    <span>Description</span>
                    <input
                      type="text"
                      value={description}
                      maxLength={240}
                      placeholder="Explains papers and challenges assumptions"
                      onChange={(event) => setDescription(event.target.value)}
                    />
                  </label>
                  <label>
                    <span>System instructions</span>
                    <textarea
                      value={instructions}
                      maxLength={12_000}
                      required
                      placeholder="Describe how this GPT should respond, what it knows, and what it should avoid."
                      onChange={(event) => setInstructions(event.target.value)}
                    />
                  </label>

                  <fieldset className="gpt-form__starters">
                    <legend>Conversation starters</legend>
                    {starters.map((starter, index) => (
                      <div className="gpt-form__starter" key={starter.id}>
                        <input
                          type="text"
                          value={starter.value}
                          maxLength={180}
                          aria-label={`Conversation starter ${index + 1}`}
                          placeholder="Summarize this topic for me"
                          onChange={(event) =>
                            updateStarter(starter.id, event.target.value)
                          }
                        />
                        <button
                          type="button"
                          aria-label={`Remove conversation starter ${index + 1}`}
                          onClick={() => removeStarter(starter.id)}
                        >
                          <X size={16} aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                    {starters.length < 4 && (
                      <button
                        type="button"
                        className="gpt-form__add-starter"
                        onClick={() =>
                          setStarters((current) => {
                            const id = `starter-${nextStarterIdRef.current++}`;
                            return [...current, starterDraft(id)];
                          })
                        }
                      >
                        <Plus size={15} aria-hidden="true" />
                        Add starter
                      </button>
                    )}
                  </fieldset>

                  <label className="gpt-form__enabled">
                    <span>
                      <strong>Enable this GPT</strong>
                      <small>
                        Enabled GPTs can start a new local conversation.
                      </small>
                    </span>
                    <input
                      type="checkbox"
                      checked={enabled}
                      onChange={(event) => setEnabled(event.target.checked)}
                    />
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
                      {dialog.type === "create" ? "Create" : "Save"}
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
