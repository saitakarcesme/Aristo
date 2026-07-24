"use client";

import {
  Download,
  ExternalLink,
  FileCode2,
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
  type MouseEvent,
} from "react";
import { createPortal } from "react-dom";
import { useFocusTrap } from "../hooks/use-focus-trap";
import { buildRestrictedSitePreviewDocument } from "../lib/sites-preview-security";
import type {
  LibraryAsset,
  LibraryAssetChanges,
  NewLibraryAsset,
} from "../lib/workspace-types";

type CreateLibraryAssetInput = Omit<NewLibraryAsset, "id">;

type SiteDialog =
  | { type: "create" }
  | { type: "edit"; site: LibraryAsset }
  | { type: "preview"; site: LibraryAsset }
  | { type: "run-confirm"; site: LibraryAsset }
  | { type: "interactive-preview"; site: LibraryAsset }
  | { type: "delete"; site: LibraryAsset };

export type SitesViewProps = {
  assets: LibraryAsset[];
  hydrated?: boolean;
  storageError?: string;
  onAddAsset: (input: CreateLibraryAssetInput) => string | void;
  onUpdateAsset: (
    assetId: string,
    changes: LibraryAssetChanges,
  ) => void;
  onDeleteAsset: (assetId: string) => void;
};

const STARTER_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>My site</title>
    <style>
      * { box-sizing: border-box; }
      body {
        min-height: 100vh;
        margin: 0;
        display: grid;
        place-items: center;
        background: #0f0f0f;
        color: #f5f5f5;
        font: 16px/1.5 system-ui, sans-serif;
      }
      main { max-width: 42rem; padding: 3rem; text-align: center; }
    </style>
  </head>
  <body>
    <main>
      <h1>Build something wonderful.</h1>
      <p>Edit this HTML in CheapLCL and preview every change locally.</p>
    </main>
  </body>
</html>`;

function normalizeSearch(value: string) {
  return value
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLocaleLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function siteFileName(value: string) {
  const clean = value.replace(/\s+/g, " ").trim();
  if (!clean) return "";
  return /\.html?$/i.test(clean) ? clean : `${clean}.html`;
}

function siteTitle(site: LibraryAsset) {
  return site.name.replace(/\.html?$/i, "");
}

function formatDate(timestamp: number) {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(timestamp));
}

function htmlByteSize(html: string) {
  return new Blob([html], { type: "text/html" }).size;
}

export function SitesView({
  assets,
  hydrated = true,
  storageError = "",
  onAddAsset,
  onUpdateAsset,
  onDeleteAsset,
}: SitesViewProps) {
  const [query, setQuery] = useState("");
  const [dialog, setDialog] = useState<SiteDialog | null>(null);
  const [name, setName] = useState("");
  const [html, setHtml] = useState(STARTER_HTML);
  const [localError, setLocalError] = useState("");
  const dialogRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLElement>(null);

  useFocusTrap({
    active: Boolean(dialog),
    containerRef: dialogRef,
    restoreFocusRef: triggerRef,
    inertSelector: ".cheaplcl-shell",
    onEscape: () => setDialog(null),
  });

  const sites = useMemo(() => {
    const normalizedQuery = normalizeSearch(query);
    return assets
      .filter(
        (asset) =>
          asset.kind === "document" &&
          asset.mimeType.toLocaleLowerCase().split(";")[0]?.trim() ===
            "text/html",
      )
      .filter((site) => {
        if (!normalizedQuery) return true;
        return normalizeSearch(
          `${site.name} ${site.content ?? ""}`,
        ).includes(normalizedQuery);
      })
      .sort((left, right) => right.updatedAt - left.updatedAt);
  }, [assets, query]);

  const rememberTrigger = (target: HTMLElement) => {
    triggerRef.current = target;
  };

  const openCreate = (event: MouseEvent<HTMLButtonElement>) => {
    rememberTrigger(event.currentTarget);
    setName("");
    setHtml(STARTER_HTML);
    setLocalError("");
    setDialog({ type: "create" });
  };

  const openEdit = (
    site: LibraryAsset,
    event: MouseEvent<HTMLButtonElement>,
  ) => {
    rememberTrigger(event.currentTarget);
    setName(siteTitle(site));
    setHtml(site.content ?? STARTER_HTML);
    setLocalError("");
    setDialog({ type: "edit", site });
  };

  const openPreview = (
    site: LibraryAsset,
    event: MouseEvent<HTMLButtonElement>,
  ) => {
    rememberTrigger(event.currentTarget);
    setDialog({ type: "preview", site });
  };

  const openDelete = (
    site: LibraryAsset,
    event: MouseEvent<HTMLButtonElement>,
  ) => {
    rememberTrigger(event.currentTarget);
    setDialog({ type: "delete", site });
  };

  const saveSite = () => {
    if (dialog?.type !== "create" && dialog?.type !== "edit") return;
    const fileName = siteFileName(name);
    if (!fileName) {
      setLocalError("Enter a site name.");
      return;
    }
    if (!html.trim()) {
      setLocalError("Enter the HTML for this site.");
      return;
    }

    const value = {
      name: fileName,
      kind: "document" as const,
      mimeType: "text/html",
      size: htmlByteSize(html),
      content: html,
    };
    if (dialog.type === "edit") {
      onUpdateAsset(dialog.site.id, value);
    } else {
      onAddAsset(value);
    }
    setDialog(null);
    setLocalError("");
  };

  const downloadSite = (site: LibraryAsset) => {
    const url = URL.createObjectURL(
      new Blob([site.content ?? ""], { type: "text/html" }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = siteFileName(site.name);
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  };

  const editableDialog =
    dialog?.type === "create" || dialog?.type === "edit";
  const restrictedEditorPreview = useMemo(
    () => buildRestrictedSitePreviewDocument(html),
    [html],
  );

  return (
    <main id="main" className="workspace-view sites-view">
      <div className="workspace-view__inner sites-view__inner">
        <header className="workspace-page-header sites-page-header">
          <div>
            <h1>Sites</h1>
            <p>Create, preview, and keep standalone HTML sites on this device.</p>
          </div>
        </header>

        {storageError && (
          <p className="workspace-status workspace-status--error" role="alert">
            {storageError}
          </p>
        )}

        <div className="sites-toolbar">
          <label className="workspace-search">
            <Search size={18} aria-hidden="true" />
            <span className="sr-only">Search sites</span>
            <input
              type="search"
              value={query}
              placeholder="Search sites"
              onChange={(event) => setQuery(event.target.value)}
            />
            {query && (
              <button
                type="button"
                aria-label="Clear sites search"
                onClick={() => setQuery("")}
              >
                <X size={17} aria-hidden="true" />
              </button>
            )}
          </label>
          <button
            type="button"
            className="workspace-button workspace-button--primary"
            onClick={openCreate}
          >
            <Plus size={17} aria-hidden="true" />
            New site
          </button>
        </div>

        <p className="workspace-result-count" aria-live="polite">
          {sites.length} {sites.length === 1 ? "site" : "sites"}
        </p>

        {!hydrated ? (
          <div className="workspace-empty" role="status">
            <span className="workspace-loading-dot" aria-hidden="true" />
            <p>Loading your sites…</p>
          </div>
        ) : sites.length ? (
          <section className="sites-grid" aria-label="Local sites">
            {sites.map((site) => (
              <article className="site-card" key={site.id}>
                <div className="site-card__preview">
                  <div className="site-card__snapshot" aria-hidden="true">
                    <FileCode2 size={30} />
                    <span>{siteTitle(site)}</span>
                    <small>HTML site</small>
                  </div>
                  <button
                    type="button"
                    aria-label={`Open ${siteTitle(site)} safe preview`}
                    onClick={(event) => openPreview(site, event)}
                  >
                    <ExternalLink size={16} aria-hidden="true" />
                    Safe preview
                  </button>
                </div>
                <div className="site-card__body">
                  <div className="site-card__copy">
                    <h2 title={siteTitle(site)}>{siteTitle(site)}</h2>
                    <p>Updated {formatDate(site.updatedAt)} · Saved locally</p>
                  </div>
                  <div
                    className="site-card__actions"
                    role="group"
                    aria-label={`${siteTitle(site)} actions`}
                  >
                    <button
                      type="button"
                      aria-label={`Download ${siteTitle(site)}`}
                      title="Download HTML"
                      onClick={() => downloadSite(site)}
                    >
                      <Download size={17} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Edit ${siteTitle(site)}`}
                      title="Edit"
                      onClick={(event) => openEdit(site, event)}
                    >
                      <Pencil size={16} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="is-danger"
                      aria-label={`Delete ${siteTitle(site)}`}
                      title="Delete"
                      onClick={(event) => openDelete(site, event)}
                    >
                      <Trash2 size={17} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </section>
        ) : (
          <div className="workspace-empty sites-empty">
            <FileCode2 size={30} aria-hidden="true" />
            <h2>{query ? "No sites found" : "Create your first site"}</h2>
            <p>
              {query
                ? "Try another search."
                : "Write HTML, preview it safely, and download the complete file."}
            </p>
            {!query && (
              <button
                type="button"
                className="workspace-button workspace-button--primary"
                onClick={openCreate}
              >
                <Plus size={17} aria-hidden="true" />
                New site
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
              className={`workspace-dialog sites-dialog sites-dialog--${dialog.type}`}
              role={
                dialog.type === "delete" || dialog.type === "run-confirm"
                  ? "alertdialog"
                  : "dialog"
              }
              aria-modal="true"
              aria-labelledby="sites-dialog-title"
            >
              <div className="workspace-dialog__header">
                <h2 id="sites-dialog-title">
                  {dialog.type === "create"
                    ? "Create a site"
                    : dialog.type === "edit"
                      ? `Edit ${siteTitle(dialog.site)}`
                      : dialog.type === "preview"
                        ? siteTitle(dialog.site)
                        : dialog.type === "run-confirm"
                          ? "Run this site's code?"
                          : dialog.type === "interactive-preview"
                            ? `${siteTitle(dialog.site)} · Interactive preview`
                            : "Delete site?"}
                </h2>
                <button
                  type="button"
                  aria-label="Close dialog"
                  onClick={() => setDialog(null)}
                >
                  <X size={19} aria-hidden="true" />
                </button>
              </div>

              {editableDialog ? (
                <form
                  className="sites-editor"
                  onSubmit={(event) => {
                    event.preventDefault();
                    saveSite();
                  }}
                >
                  <label className="workspace-field sites-name-field">
                    <span>Name</span>
                    <input
                      type="text"
                      value={name}
                      maxLength={120}
                      required
                      data-initial-focus
                      onChange={(event) => setName(event.target.value)}
                    />
                  </label>
                  <div className="sites-editor__panes">
                    <label className="workspace-field">
                      <span>HTML</span>
                      <textarea
                        value={html}
                        spellCheck={false}
                        aria-label="Site HTML"
                        onChange={(event) => setHtml(event.target.value)}
                      />
                    </label>
                    <div className="sites-editor__preview">
                      <span>Safe preview · scripts and external requests blocked</span>
                      <iframe
                        title="Safe live site preview"
                        sandbox=""
                        referrerPolicy="no-referrer"
                        srcDoc={restrictedEditorPreview}
                      />
                    </div>
                  </div>
                  {localError && (
                    <p className="workspace-dialog__error" role="alert">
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
                      {dialog.type === "create" ? "Create" : "Save"}
                    </button>
                  </div>
                </form>
              ) : dialog.type === "preview" ? (
                <>
                  <div className="sites-full-preview">
                    <iframe
                      title={`${siteTitle(dialog.site)} safe preview`}
                      sandbox=""
                      referrerPolicy="no-referrer"
                      srcDoc={buildRestrictedSitePreviewDocument(
                        dialog.site.content ?? "",
                      )}
                      data-initial-focus
                    />
                  </div>
                  <div className="sites-preview-boundary">
                    <p>
                      Safe preview blocks scripts and external requests. Only
                      run code you trust.
                    </p>
                    <button
                      type="button"
                      className="workspace-button workspace-button--secondary"
                      onClick={() =>
                        setDialog({ type: "run-confirm", site: dialog.site })
                      }
                    >
                      Run interactive preview
                    </button>
                  </div>
                </>
              ) : dialog.type === "run-confirm" ? (
                <>
                  <p className="workspace-dialog__description">
                    Interactive preview allows this site&apos;s JavaScript to
                    run and make network requests. It remains isolated from
                    CheapLCL storage, but untrusted code may consume resources
                    or contact third parties.
                  </p>
                  <div className="workspace-dialog__actions">
                    <button
                      type="button"
                      className="workspace-button workspace-button--secondary"
                      data-initial-focus
                      onClick={() =>
                        setDialog({ type: "preview", site: dialog.site })
                      }
                    >
                      Keep scripts blocked
                    </button>
                    <button
                      type="button"
                      className="workspace-button workspace-button--danger"
                      onClick={() =>
                        setDialog({
                          type: "interactive-preview",
                          site: dialog.site,
                        })
                      }
                    >
                      I trust this site — run code
                    </button>
                  </div>
                </>
              ) : dialog.type === "interactive-preview" ? (
                <>
                  <div className="sites-preview-warning" role="status">
                    <span>
                      Interactive preview is running site scripts. External
                      requests may be sent.
                    </span>
                    <button
                      type="button"
                      className="workspace-button workspace-button--secondary"
                      onClick={() =>
                        setDialog({ type: "preview", site: dialog.site })
                      }
                    >
                      Stop scripts
                    </button>
                  </div>
                  <div className="sites-full-preview sites-full-preview--interactive">
                    <iframe
                      title={`${siteTitle(dialog.site)} interactive preview`}
                      sandbox="allow-scripts"
                      referrerPolicy="no-referrer"
                      srcDoc={dialog.site.content ?? ""}
                      data-initial-focus
                    />
                  </div>
                </>
              ) : (
                <>
                  <p className="workspace-dialog__description">
                    “{siteTitle(dialog.site)}” and its local HTML will be
                    permanently removed from this device.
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
                      onClick={() => {
                        onDeleteAsset(dialog.site.id);
                        setDialog(null);
                      }}
                    >
                      Delete
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>,
          document.body,
        )}
    </main>
  );
}
