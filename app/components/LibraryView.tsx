"use client";

import {
  Download,
  ChevronRight,
  Eye,
  FileImage,
  FilePlus2,
  FileText,
  Folder,
  Grid2X2,
  List,
  MessageSquarePlus,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  useMemo,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import { createPortal } from "react-dom";
import { useFocusTrap } from "../hooks/use-focus-trap";
import {
  isSafeLibraryDataMimeType,
  libraryAssetDownloadBlob,
  MAX_LIBRARY_ASSET_BYTES,
  normalizeLibraryMimeType,
  sanitizeLibraryAssetDataUrl,
} from "../lib/library-asset-security";
import type {
  LibraryAsset,
  LibraryAssetChanges,
  LibraryAssetKind,
  NewLibraryAsset,
} from "../lib/workspace-types";

type CreateLibraryAssetInput = Omit<NewLibraryAsset, "id">;
export type LibraryFilter = "all" | LibraryAssetKind;
type LibraryLayout = "grid" | "list";
type LibraryDialog =
  | { type: "note" }
  | { type: "folder" }
  | { type: "preview"; asset: LibraryAsset }
  | { type: "rename"; asset: LibraryAsset }
  | { type: "delete"; asset: LibraryAsset };

export type LibraryViewProps = {
  assets: LibraryAsset[];
  title?: string;
  initialFilter?: LibraryFilter;
  lockedToInitialFilter?: boolean;
  hydrated?: boolean;
  storageError?: string;
  onAddAsset: (input: CreateLibraryAssetInput) => string | void;
  onUpdateAsset: (
    assetId: string,
    changes: LibraryAssetChanges,
  ) => void;
  onDeleteAsset: (assetId: string) => void;
  onUseInChat?: (asset: LibraryAsset) => void;
};

const FILTERS: ReadonlyArray<{
  id: LibraryFilter;
  label: string;
}> = [
  { id: "all", label: "All" },
  { id: "image", label: "Images" },
  { id: "document", label: "Documents" },
];

const TEXT_EXTENSIONS =
  /\.(?:txt|md|markdown|csv|json|log|xml|ya?ml|html?|css|jsx?|tsx?|py|rs|go|java|c|cpp|h)$/i;

function normalizeLibraryText(value: string) {
  return value
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replaceAll("ı", "i")
    .toLocaleLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function isTextDocument(file: File) {
  return (
    file.type.startsWith("text/") ||
    file.type === "application/json" ||
    file.type === "application/xml" ||
    TEXT_EXTENSIONS.test(file.name)
  );
}

function readFileAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () =>
      reject(reader.error ?? new Error(`${file.name} could not be read.`));
    reader.onload = () =>
      typeof reader.result === "string"
        ? resolve(reader.result)
        : reject(new Error(`${file.name} could not be read.`));
    reader.readAsDataURL(file);
  });
}

async function assetInputFromFile(
  file: File,
): Promise<CreateLibraryAssetInput> {
  if (file.size > MAX_LIBRARY_ASSET_BYTES) {
    throw new Error(`${file.name} is larger than 20 MB.`);
  }

  const kind: LibraryAssetKind = file.type.startsWith("image/")
    ? "image"
    : "document";
  const mimeType = normalizeLibraryMimeType(
    file.type || "application/octet-stream",
  );
  const base = {
    name: file.name,
    kind,
    mimeType,
    size: file.size,
  };

  if (kind === "document" && isTextDocument(file)) {
    return { ...base, content: await file.text() };
  }
  if (!isSafeLibraryDataMimeType(kind, mimeType)) {
    throw new Error(`${file.name} uses an unsupported file format.`);
  }
  return { ...base, dataUrl: await readFileAsDataUrl(file) };
}

function formatAssetSize(size: number) {
  if (!Number.isFinite(size) || size <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const unit = Math.min(
    units.length - 1,
    Math.floor(Math.log(size) / Math.log(1024)),
  );
  const value = size / 1024 ** unit;
  return `${new Intl.NumberFormat("en-US", {
    maximumFractionDigits: value >= 10 || unit === 0 ? 0 : 1,
  }).format(value)} ${units[unit]}`;
}

function formatAssetDate(timestamp: number) {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(timestamp));
}

function countFolderDescendants(assets: LibraryAsset[], folderId: string) {
  const descendants = new Set([folderId]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const asset of assets) {
      if (
        asset.parentId &&
        descendants.has(asset.parentId) &&
        !descendants.has(asset.id)
      ) {
        descendants.add(asset.id);
        changed = true;
      }
    }
  }
  return Math.max(0, descendants.size - 1);
}

function noteFileName(value: string) {
  const name = value.replace(/\s+/g, " ").trim();
  if (!name) return "";
  return /\.[a-z0-9]+$/i.test(name) ? name : `${name}.md`;
}

export function LibraryView({
  assets,
  title = "Library",
  initialFilter = "all",
  lockedToInitialFilter = false,
  hydrated = true,
  storageError = "",
  onAddAsset,
  onUpdateAsset,
  onDeleteAsset,
  onUseInChat,
}: LibraryViewProps) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<LibraryFilter>(initialFilter);
  const [layout, setLayout] = useState<LibraryLayout>("grid");
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [newMenuOpen, setNewMenuOpen] = useState(false);
  const [dialog, setDialog] = useState<LibraryDialog | null>(null);
  const [dialogName, setDialogName] = useState("");
  const [noteContent, setNoteContent] = useState("");
  const [previewEditing, setPreviewEditing] = useState(false);
  const [previewNotice, setPreviewNotice] = useState("");
  const [uploading, setUploading] = useState(false);
  const [localError, setLocalError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const previewEditorRef = useRef<HTMLTextAreaElement>(null);
  const dialogTriggerRef = useRef<HTMLElement>(null);
  const newMenuRef = useRef<HTMLDivElement>(null);
  const newMenuButtonRef = useRef<HTMLButtonElement>(null);
  const initialNewMenuFocusRef = useRef<"first" | "last">("first");
  const imageOnly =
    lockedToInitialFilter && initialFilter === "image";

  useFocusTrap({
    active: Boolean(dialog),
    containerRef: dialogRef,
    restoreFocusRef: dialogTriggerRef,
    inertSelector: ".cheaplcl-shell",
    onEscape: () => setDialog(null),
  });

  useEffect(() => {
    if (!newMenuOpen) return;

    const focusFrame = window.requestAnimationFrame(() => {
      const items = Array.from(
        newMenuRef.current?.querySelectorAll<HTMLButtonElement>(
          '[role="menuitem"]:not(:disabled)',
        ) ?? [],
      );
      const target =
        initialNewMenuFocusRef.current === "last"
          ? items.at(-1)
          : items[0];
      target?.focus();
    });
    const handlePointerDown = (event: PointerEvent) => {
      const menu = newMenuRef.current;
      if (menu && !event.composedPath().includes(menu)) {
        setNewMenuOpen(false);
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      window.cancelAnimationFrame(focusFrame);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [newMenuOpen]);

  useEffect(() => {
    if (!previewEditing) return;
    const focusFrame = window.requestAnimationFrame(() => {
      previewEditorRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(focusFrame);
  }, [previewEditing]);

  const visibleAssets = useMemo(() => {
    const normalizedQuery = normalizeLibraryText(query);
    return [...assets]
      .filter(
        (asset) =>
          imageOnly ||
          Boolean(normalizedQuery) ||
          (asset.parentId ?? null) === currentFolderId,
      )
      .filter(
        (asset) =>
          filter === "all" ||
          (asset.kind !== "folder" && asset.kind === filter),
      )
      .filter((asset) => {
        if (!normalizedQuery) return true;
        return normalizeLibraryText(
          `${asset.name} ${asset.content ?? ""}`,
        ).includes(normalizedQuery);
      })
      .sort((left, right) => right.updatedAt - left.updatedAt);
  }, [assets, currentFolderId, filter, imageOnly, query]);
  const currentFolder =
    assets.find(
      (asset) => asset.id === currentFolderId && asset.kind === "folder",
    ) ?? null;

  const rememberTrigger = (target: HTMLElement) => {
    dialogTriggerRef.current = target;
  };

  const openNoteDialog = (event: MouseEvent<HTMLButtonElement>) => {
    rememberTrigger(newMenuButtonRef.current ?? event.currentTarget);
    setDialogName("");
    setNoteContent("");
    setLocalError("");
    setDialog({ type: "note" });
  };

  const openFolderDialog = (event: MouseEvent<HTMLButtonElement>) => {
    rememberTrigger(newMenuButtonRef.current ?? event.currentTarget);
    setDialogName("");
    setNoteContent("");
    setLocalError("");
    setDialog({ type: "folder" });
  };

  const openRenameDialog = (
    asset: LibraryAsset,
    event: MouseEvent<HTMLButtonElement>,
  ) => {
    rememberTrigger(event.currentTarget);
    setDialogName(asset.name);
    setLocalError("");
    setDialog({ type: "rename", asset });
  };

  const openPreviewDialog = (
    asset: LibraryAsset,
    event: MouseEvent<HTMLButtonElement>,
  ) => {
    rememberTrigger(event.currentTarget);
    setNoteContent(asset.content ?? "");
    setPreviewEditing(false);
    setPreviewNotice("");
    setLocalError("");
    setDialog({ type: "preview", asset });
  };

  const openDeleteDialog = (
    asset: LibraryAsset,
    event: MouseEvent<HTMLButtonElement>,
  ) => {
    rememberTrigger(event.currentTarget);
    setLocalError("");
    setDialog({ type: "delete", asset });
  };

  const handleUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!files.length) return;

    setUploading(true);
    setLocalError("");
    const errors: string[] = [];
    for (const file of files) {
      if (imageOnly && !file.type.startsWith("image/")) {
        errors.push(`${file.name} is not an image.`);
        continue;
      }
      try {
        onAddAsset({
          ...(await assetInputFromFile(file)),
          ...(!imageOnly && currentFolderId
            ? { parentId: currentFolderId }
            : {}),
        });
      } catch (error) {
        errors.push(
          error instanceof Error
            ? error.message
            : `${file.name} could not be uploaded.`,
        );
      }
    }
    setUploading(false);
    if (errors.length) setLocalError(errors.join(" "));
  };

  const submitDialog = () => {
    if (
      !dialog ||
      dialog.type === "delete" ||
      dialog.type === "preview"
    ) {
      return;
    }
    const name =
      dialog.type === "note"
        ? noteFileName(dialogName)
        : dialogName.replace(/\s+/g, " ").trim();
    if (!name) {
      setLocalError("Enter a name.");
      return;
    }

    if (dialog.type === "note") {
      const content = noteContent.trimEnd();
      onAddAsset({
        name,
        kind: "document",
        mimeType: "text/markdown",
        size: new Blob([content]).size,
        content,
        ...(currentFolderId ? { parentId: currentFolderId } : {}),
      });
    } else if (dialog.type === "folder") {
      onAddAsset({
        name,
        kind: "folder",
        mimeType: "application/x-directory",
        size: 0,
        ...(currentFolderId ? { parentId: currentFolderId } : {}),
      });
    } else {
      onUpdateAsset(dialog.asset.id, { name });
    }
    setDialog(null);
    setLocalError("");
  };

  const confirmDelete = () => {
    if (dialog?.type !== "delete") return;
    onDeleteAsset(dialog.asset.id);
    setDialog(null);
  };

  const savePreviewContent = () => {
    if (dialog?.type !== "preview") return;
    const currentAsset =
      assets.find((asset) => asset.id === dialog.asset.id) ?? dialog.asset;
    if (
      currentAsset.kind !== "document" ||
      typeof currentAsset.content !== "string"
    ) {
      return;
    }
    const size = new Blob([noteContent]).size;
    onUpdateAsset(currentAsset.id, {
      content: noteContent,
      size,
    });
    setDialog({
      type: "preview",
      asset: {
        ...currentAsset,
        content: noteContent,
        size,
      },
    });
    setPreviewEditing(false);
    setPreviewNotice("Changes saved.");
  };

  const downloadAsset = (asset: LibraryAsset) => {
    if (asset.kind === "folder") {
      setCurrentFolderId(asset.id);
      return;
    }
    const blob = libraryAssetDownloadBlob(asset);
    if (!blob) {
      setLocalError(`${asset.name} could not be downloaded safely.`);
      return;
    }
    const anchor = document.createElement("a");
    const objectUrl = URL.createObjectURL(blob);
    anchor.download =
      asset.name.replace(/[\u0000-\u001f\u007f/\\:*?"<>|]+/g, "_") ||
      "download";
    anchor.href = objectUrl;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
  };

  const handleFilterKeys = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const current = FILTERS.findIndex((item) => item.id === filter);
    const direction = event.key === "ArrowRight" ? 1 : -1;
    const next = (current + direction + FILTERS.length) % FILTERS.length;
    const nextFilter = FILTERS[next]?.id ?? "all";
    setFilter(nextFilter);
    event.currentTarget
      .querySelector<HTMLButtonElement>(`[data-filter="${nextFilter}"]`)
      ?.focus();
  };

  const restoreNewMenuButtonFocus = () => {
    window.requestAnimationFrame(() => {
      if (newMenuButtonRef.current?.isConnected) {
        newMenuButtonRef.current.focus();
      }
    });
  };

  const handleNewMenuButtonKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
  ) => {
    if (
      newMenuOpen ||
      (event.key !== "ArrowDown" && event.key !== "ArrowUp")
    ) {
      return;
    }
    event.preventDefault();
    initialNewMenuFocusRef.current =
      event.key === "ArrowUp" ? "last" : "first";
    setNewMenuOpen(true);
  };

  const handleNewMenuKeyDown = (
    event: KeyboardEvent<HTMLDivElement>,
  ) => {
    if (!newMenuOpen) return;

    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      setNewMenuOpen(false);
      restoreNewMenuButtonFocus();
      return;
    }

    if (event.key === "Tab") {
      setNewMenuOpen(false);
      return;
    }

    if (
      event.key !== "ArrowDown" &&
      event.key !== "ArrowUp" &&
      event.key !== "Home" &&
      event.key !== "End"
    ) {
      return;
    }

    const items = Array.from(
      newMenuRef.current?.querySelectorAll<HTMLButtonElement>(
        '[role="menuitem"]:not(:disabled)',
      ) ?? [],
    );
    if (!items.length) return;

    event.preventDefault();
    event.stopPropagation();
    const activeIndex = items.findIndex(
      (item) => item === document.activeElement,
    );
    let nextIndex = 0;
    if (event.key === "ArrowDown") {
      nextIndex = activeIndex < 0 ? 0 : (activeIndex + 1) % items.length;
    } else if (event.key === "ArrowUp") {
      nextIndex =
        activeIndex <= 0 ? items.length - 1 : activeIndex - 1;
    } else if (event.key === "End") {
      nextIndex = items.length - 1;
    }
    items[nextIndex]?.focus();
  };

  const error = localError || storageError;
  const deleteDescendantCount =
    dialog?.type === "delete" && dialog.asset.kind === "folder"
      ? countFolderDescendants(assets, dialog.asset.id)
      : 0;
  const previewAsset =
    dialog?.type === "preview"
      ? assets.find((asset) => asset.id === dialog.asset.id) ?? dialog.asset
      : null;
  const previewIsEditable =
    previewAsset?.kind === "document" &&
    typeof previewAsset.content === "string";
  const previewDataUrl = previewAsset
    ? sanitizeLibraryAssetDataUrl(previewAsset)
    : undefined;

  return (
    <main id="main" className="workspace-view library-view">
      <div className="workspace-view__inner">
        <header className="workspace-page-header">
          <div>
            <h1>{title}</h1>
          </div>
        </header>

        {error && (
          <p className="workspace-status workspace-status--error" role="alert">
            {error}
          </p>
        )}

        <div className="library-primary-toolbar">
          <label className="workspace-search">
            <Search size={18} aria-hidden="true" />
            <span className="sr-only">Search {title}</span>
            <input
              type="search"
              value={query}
              placeholder={`Search ${title.toLocaleLowerCase()}`}
              onChange={(event) => setQuery(event.target.value)}
            />
            {query && (
              <button
                type="button"
                aria-label={`Clear ${title} search`}
                onClick={() => setQuery("")}
              >
                <X size={17} aria-hidden="true" />
              </button>
            )}
          </label>

          <div
            ref={newMenuRef}
            className="library-new-menu"
            onKeyDown={handleNewMenuKeyDown}
          >
            {imageOnly ? (
              <button
                type="button"
                className="workspace-button workspace-button--primary"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={17} aria-hidden="true" />
                <span>{uploading ? "Uploading…" : "Upload"}</span>
              </button>
            ) : (
              <button
                ref={newMenuButtonRef}
                type="button"
                className="workspace-button workspace-button--primary"
                aria-haspopup="menu"
                aria-expanded={newMenuOpen}
                onKeyDown={handleNewMenuButtonKeyDown}
                onClick={() => {
                  if (!newMenuOpen) {
                    initialNewMenuFocusRef.current = "first";
                  }
                  setNewMenuOpen((current) => !current);
                }}
              >
                <Plus size={17} aria-hidden="true" />
                <span>New</span>
              </button>
            )}
            {!imageOnly && newMenuOpen && (
              <div className="library-new-menu__popover" role="menu">
                <button
                  type="button"
                  role="menuitem"
                  disabled={uploading}
                  onClick={() => {
                    setNewMenuOpen(false);
                    newMenuButtonRef.current?.focus();
                    fileInputRef.current?.click();
                  }}
                >
                  <Upload size={18} aria-hidden="true" />
                  <span>{uploading ? "Uploading…" : "Upload"}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={(event) => {
                    setNewMenuOpen(false);
                    openFolderDialog(event);
                  }}
                >
                  <Folder size={18} aria-hidden="true" />
                  <span>Folder</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={(event) => {
                    setNewMenuOpen(false);
                    openNoteDialog(event);
                  }}
                >
                  <FilePlus2 size={18} aria-hidden="true" />
                  <span>Note</span>
                </button>
              </div>
            )}
            <input
              ref={fileInputRef}
              className="sr-only"
              type="file"
              tabIndex={-1}
              multiple
              accept={
                imageOnly
                  ? "image/*"
                  : "image/*,.pdf,.doc,.docx,.txt,.md,.markdown,.csv,.json,.xml,.yaml,.yml"
              }
              aria-label={`Upload files to ${title}`}
              onChange={(event) => void handleUpload(event)}
            />
          </div>
        </div>

        <div
          className={`library-secondary-toolbar${
            lockedToInitialFilter ? " is-filter-locked" : ""
          }`}
        >
          {!lockedToInitialFilter && (
            <div
              className="workspace-tabs"
              role="tablist"
              aria-label={`${title} filters`}
              onKeyDown={handleFilterKeys}
            >
              {FILTERS.map((item) => (
                <button
                  type="button"
                  role="tab"
                  data-filter={item.id}
                  aria-selected={filter === item.id}
                  className={filter === item.id ? "is-active" : ""}
                  key={item.id}
                  onClick={() => setFilter(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}

          <div
            className="workspace-layout-toggle"
            role="group"
            aria-label="Library layout"
          >
            <button
              type="button"
              aria-label="Grid view"
              aria-pressed={layout === "grid"}
              onClick={() => setLayout("grid")}
            >
              <Grid2X2 size={17} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="List view"
              aria-pressed={layout === "list"}
              onClick={() => setLayout("list")}
            >
              <List size={18} aria-hidden="true" />
            </button>
          </div>
        </div>

        {!imageOnly && currentFolder && !query && (
          <nav className="library-breadcrumbs" aria-label="Library folders">
            <button type="button" onClick={() => setCurrentFolderId(null)}>
              {title}
            </button>
            <ChevronRight size={14} aria-hidden="true" />
            <span>{currentFolder.name}</span>
          </nav>
        )}

        <p className="workspace-result-count" aria-live="polite">
          {visibleAssets.length}{" "}
          {visibleAssets.length === 1 ? "item" : "items"}
        </p>

        {!hydrated ? (
          <div className="workspace-empty" role="status">
            <span className="workspace-loading-dot" aria-hidden="true" />
            <p>Loading your library…</p>
          </div>
        ) : visibleAssets.length ? (
          <div
            className={`library-assets library-assets--${layout}`}
            role="tabpanel"
            aria-label={`${FILTERS.find((item) => item.id === filter)?.label ?? "All"} ${title} items`}
          >
            {visibleAssets.map((asset) => {
              const previewUrl = sanitizeLibraryAssetDataUrl(asset);
              return (
                <article className="library-asset" key={asset.id}>
                <button
                  type="button"
                  className="library-asset__preview library-asset__open"
                  aria-label={
                    asset.kind === "folder"
                      ? `Open ${asset.name}`
                      : `Preview ${asset.name}`
                  }
                  onClick={(event) => {
                    if (asset.kind === "folder") {
                      setCurrentFolderId(asset.id);
                    } else {
                      openPreviewDialog(asset, event);
                    }
                  }}
                >
                  {asset.kind === "folder" ? (
                    <span className="library-folder-open">
                      <Folder size={32} aria-hidden="true" />
                    </span>
                  ) : asset.kind === "image" && previewUrl ? (
                    // Uploaded data URLs stay local and are safe to preview as images.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={previewUrl} alt="" loading="lazy" />
                  ) : asset.kind === "image" ? (
                    <FileImage size={28} aria-hidden="true" />
                  ) : (
                    <FileText size={28} aria-hidden="true" />
                  )}
                </button>
                <div className="library-asset__copy">
                  <h2 title={asset.name}>{asset.name}</h2>
                  <p>
                    {asset.kind === "folder"
                      ? "Folder"
                      : asset.kind === "image"
                        ? "Image"
                        : "Document"}
                    <span aria-hidden="true"> · </span>
                    {formatAssetSize(asset.size)}
                    <span aria-hidden="true"> · </span>
                    {formatAssetDate(asset.updatedAt)}
                  </p>
                </div>
                <div
                  className="library-asset__actions"
                  role="group"
                  aria-label={`${asset.name} actions`}
                >
                  {asset.kind !== "folder" && (
                    <button
                      type="button"
                      aria-label={`Preview ${asset.name}`}
                      title="Preview"
                      onClick={(event) => openPreviewDialog(asset, event)}
                    >
                      <Eye size={17} aria-hidden="true" />
                    </button>
                  )}
                  {asset.kind === "document" &&
                    typeof asset.content === "string" &&
                    onUseInChat && (
                      <button
                        type="button"
                        aria-label={`Use ${asset.name} in chat`}
                        title="Use in chat"
                        onClick={() => onUseInChat(asset)}
                      >
                        <MessageSquarePlus size={17} aria-hidden="true" />
                      </button>
                    )}
                  <button
                    type="button"
                    aria-label={`Download ${asset.name}`}
                    title={asset.kind === "folder" ? "Open" : "Download"}
                    onClick={() => downloadAsset(asset)}
                  >
                    {asset.kind === "folder" ? (
                      <Folder size={17} aria-hidden="true" />
                    ) : (
                      <Download size={17} aria-hidden="true" />
                    )}
                  </button>
                  <button
                    type="button"
                    aria-label={`Rename ${asset.name}`}
                    title="Rename"
                    onClick={(event) => openRenameDialog(asset, event)}
                  >
                    <Pencil size={16} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="is-danger"
                    aria-label={`Delete ${asset.name}`}
                    title="Delete"
                    onClick={(event) => openDeleteDialog(asset, event)}
                  >
                    <Trash2 size={17} aria-hidden="true" />
                  </button>
                </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="workspace-empty">
            <FileImage size={30} aria-hidden="true" />
            <h2>
              {query
                ? "No items found"
                : imageOnly
                  ? "No images yet"
                  : "Your library is empty"}
            </h2>
            <p>
              {query
                ? "Try another search or filter."
                : imageOnly
                  ? "Upload an image to keep it on this device."
                  : "Upload a file or create a note to keep it here."}
            </p>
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
              className={`workspace-dialog${
                dialog.type === "preview"
                  ? " workspace-dialog--library-preview"
                  : ""
              }`}
              role={dialog.type === "delete" ? "alertdialog" : "dialog"}
              aria-modal="true"
              aria-labelledby="library-dialog-title"
              aria-describedby={
                dialog.type === "preview"
                  ? "library-preview-description"
                  : undefined
              }
            >
              <div className="workspace-dialog__header">
                <h2 id="library-dialog-title">
                  {dialog.type === "note"
                    ? "Create a note"
                    : dialog.type === "folder"
                      ? "Create a folder"
                    : dialog.type === "preview"
                      ? dialog.asset.name
                    : dialog.type === "rename"
                      ? "Rename item"
                      : "Delete item?"}
                </h2>
                <button
                  type="button"
                  aria-label="Close dialog"
                  onClick={() => setDialog(null)}
                >
                  <X size={19} aria-hidden="true" />
                </button>
              </div>

              {dialog.type === "preview" && previewAsset ? (
                <>
                  <p
                    id="library-preview-description"
                    className="library-preview__metadata"
                  >
                    {previewAsset.kind === "image" ? "Image" : "Document"}
                    <span aria-hidden="true"> · </span>
                    {formatAssetSize(previewAsset.size)}
                    <span aria-hidden="true"> · </span>
                    Updated {formatAssetDate(previewAsset.updatedAt)}
                  </p>

                  <div className="library-preview__surface">
                    {previewAsset.kind === "image" && previewDataUrl ? (
                      // Uploaded data URLs stay local and are safe to preview as images.
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={previewDataUrl}
                        alt={previewAsset.name}
                      />
                    ) : previewAsset.mimeType === "application/pdf" &&
                      previewDataUrl ? (
                      <iframe
                        src={previewDataUrl}
                        title={`${previewAsset.name} preview`}
                        sandbox=""
                        referrerPolicy="no-referrer"
                      />
                    ) : previewIsEditable && previewEditing ? (
                      <textarea
                        ref={previewEditorRef}
                        className="library-preview__editor"
                        value={noteContent}
                        maxLength={200_000}
                        aria-label={`Edit ${previewAsset.name}`}
                        data-initial-focus
                        onChange={(event) => {
                          setNoteContent(event.target.value);
                          setPreviewNotice("");
                        }}
                      />
                    ) : previewIsEditable ? (
                      <pre tabIndex={0}>
                        {previewAsset.content || "This document is empty."}
                      </pre>
                    ) : (
                      <div className="library-preview__unsupported">
                        <FileText size={34} aria-hidden="true" />
                        <strong>Preview unavailable</strong>
                        <span>
                          Download this file to open it in a compatible app.
                        </span>
                      </div>
                    )}
                  </div>

                  <p
                    className="library-preview__notice"
                    role="status"
                    aria-live="polite"
                  >
                    {previewNotice}
                  </p>

                  <div className="workspace-dialog__actions library-preview__actions">
                    <button
                      type="button"
                      className="workspace-button workspace-button--secondary"
                      onClick={() => downloadAsset(previewAsset)}
                    >
                      <Download size={16} aria-hidden="true" />
                      Download
                    </button>
                    {previewIsEditable && onUseInChat && (
                      <button
                        type="button"
                        className="workspace-button workspace-button--secondary"
                        onClick={() => onUseInChat(previewAsset)}
                      >
                        <MessageSquarePlus size={16} aria-hidden="true" />
                        Use in chat
                      </button>
                    )}
                    {previewIsEditable &&
                      (previewEditing ? (
                        <>
                          <button
                            type="button"
                            className="workspace-button workspace-button--secondary"
                            onClick={() => {
                              setNoteContent(previewAsset.content ?? "");
                              setPreviewEditing(false);
                              setPreviewNotice("");
                            }}
                          >
                            Cancel editing
                          </button>
                          <button
                            type="button"
                            className="workspace-button workspace-button--primary"
                            onClick={savePreviewContent}
                          >
                            Save changes
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className="workspace-button workspace-button--primary"
                          onClick={() => {
                            setNoteContent(previewAsset.content ?? "");
                            setPreviewEditing(true);
                            setPreviewNotice("");
                          }}
                        >
                          <Pencil size={16} aria-hidden="true" />
                          Edit content
                        </button>
                      ))}
                  </div>
                </>
              ) : dialog.type === "delete" ? (
                <>
                  <p className="workspace-dialog__description">
                    “{dialog.asset.name}” will be permanently removed from this
                    device.
                    {deleteDescendantCount
                      ? ` ${deleteDescendantCount} item${deleteDescendantCount === 1 ? "" : "s"} inside this folder will also be deleted.`
                      : ""}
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
                  onSubmit={(event) => {
                    event.preventDefault();
                    submitDialog();
                  }}
                >
                  <label className="workspace-field">
                    <span>Name</span>
                    <input
                      type="text"
                      value={dialogName}
                      maxLength={120}
                      required
                      data-initial-focus
                      onChange={(event) => setDialogName(event.target.value)}
                    />
                  </label>
                  {dialog.type === "note" && (
                    <label className="workspace-field">
                      <span>Note</span>
                      <textarea
                        value={noteContent}
                        rows={8}
                        maxLength={200_000}
                        placeholder="Write anything…"
                        onChange={(event) => setNoteContent(event.target.value)}
                      />
                    </label>
                  )}
                  {localError && (
                    <p
                      className="workspace-dialog__error"
                      role="alert"
                    >
                      {localError}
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
                      {dialog.type === "note" || dialog.type === "folder"
                        ? "Create"
                        : "Save"}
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
