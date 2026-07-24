"use client";

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { useFocusTrap } from "../hooks/use-focus-trap";
import { CloseIcon } from "../icons";
import {
  applyDataTransferImport,
  createCheapLCLWorkspaceExportBlob,
  inspectConversationTransferFile,
  type DataTransferPreview,
  type ImportMode,
} from "../lib/data-transfer";
import type { Conversation } from "../lib/types";
import type { WorkspaceData } from "../lib/workspace-types";
import "../styles/data-transfer.css";

export type DataTransferImportResult = {
  mode: ImportMode;
  source: DataTransferPreview["source"];
  importedConversations: Conversation[];
  importedWorkspace: boolean;
  conversations: Conversation[];
  workspace: WorkspaceData;
};

type DataTransferDialogProps = {
  open: boolean;
  conversations: Conversation[];
  workspace: WorkspaceData;
  restoreFocusRef?: RefObject<HTMLElement | null>;
  onClose: () => void;
  onImport: (
    result: DataTransferImportResult,
  ) => void | Promise<void>;
  onDownload?: (blob: Blob, filename: string) => void;
};

function exportFilename() {
  return `cheaplcl-backup-${new Date()
    .toISOString()
    .slice(0, 10)}.json`;
}

function browserDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

export function DataTransferDialog({
  open,
  conversations,
  workspace,
  restoreFocusRef,
  onClose,
  onImport,
  onDownload,
}: DataTransferDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const selectButtonRef = useRef<HTMLButtonElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<ImportMode>("merge");
  const [selectedFileName, setSelectedFileName] = useState("");
  const [preview, setPreview] = useState<DataTransferPreview | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [confirmLoss, setConfirmLoss] = useState(false);

  useFocusTrap({
    active: open,
    containerRef: dialogRef,
    initialFocusRef: selectButtonRef,
    restoreFocusRef,
    inertSelector: ".cheaplcl-shell",
    onEscape: onClose,
  });

  useEffect(() => {
    if (!open) {
      queueMicrotask(() => {
        setMode("merge");
        setSelectedFileName("");
        setPreview(null);
        setBusy(false);
        setError("");
        setConfirmReplace(false);
        setConfirmLoss(false);
        if (fileInputRef.current) fileInputRef.current.value = "";
      });
    }
  }, [open]);

  const inspectFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setError("");
    setPreview(null);
    setConfirmReplace(false);
    setConfirmLoss(false);
    setSelectedFileName(file.name);
    try {
      const nextPreview = await inspectConversationTransferFile(file);
      if (
        !nextPreview.conversationCount &&
        !nextPreview.includesWorkspace
      ) {
        throw new Error("No visible user or assistant conversations were found.");
      }
      setPreview(nextPreview);
    } catch (nextError) {
      setError(
        nextError instanceof Error
          ? nextError.message
          : "The selected export could not be inspected.",
      );
    } finally {
      setBusy(false);
    }
  };

  const commitImport = async () => {
    if (!preview || busy) return;
    if (mode === "replace" && !confirmReplace) {
      setConfirmReplace(true);
      return;
    }
    if (
      mode === "replace" &&
      preview.lossWarnings.length > 0 &&
      !confirmLoss
    ) {
      setError(
        "Review the records that will be omitted and confirm that you understand the data loss before replacing local data.",
      );
      return;
    }
    setBusy(true);
    setError("");
    const next = applyDataTransferImport(
      conversations,
      workspace,
      preview,
      mode,
    );
    try {
      await onImport({
        mode,
        source: preview.source,
        importedConversations: preview.conversations,
        importedWorkspace: next.importedWorkspace,
        conversations: next.conversations,
        workspace: next.workspace,
      });
      onClose();
    } catch (nextError) {
      setError(
        nextError instanceof Error
          ? nextError.message
          : "The conversations could not be imported.",
      );
    } finally {
      setBusy(false);
    }
  };

  const downloadExport = () => {
    try {
      const blob = createCheapLCLWorkspaceExportBlob(
        conversations,
        workspace,
      );
      const filename = exportFilename();
      if (onDownload) {
        onDownload(blob, filename);
      } else {
        browserDownload(blob, filename);
      }
    } catch (nextError) {
      setError(
        nextError instanceof Error
          ? nextError.message
          : "The conversations could not be exported.",
      );
    }
  };

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="data-transfer-backdrop"
      role="presentation"
      onMouseDown={onClose}
    >
      <div
        ref={dialogRef}
        className="data-transfer-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="data-transfer-title"
        aria-describedby="data-transfer-description"
        tabIndex={-1}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="data-transfer-dialog__header">
          <div>
            <h2 id="data-transfer-title">Data controls</h2>
            <p id="data-transfer-description">
              Import ChatGPT chats or back up the complete CheapLCL workspace.
            </p>
          </div>
          <button
            type="button"
            className="data-transfer-dialog__close"
            aria-label="Close data controls"
            onClick={onClose}
          >
            <CloseIcon size={18} strokeWidth={1.8} />
          </button>
        </header>

        <section
          className="data-transfer-section"
          aria-labelledby="import-conversations-title"
        >
          <h3 id="import-conversations-title">Import data</h3>
          <p>
            Select a CheapLCL workspace backup, an older CheapLCL chat export,
            ChatGPT conversations.json, or the ChatGPT export ZIP. If ZIP
            unpacking is unavailable, extract conversations.json and select it
            directly.
          </p>

          <input
            ref={fileInputRef}
            className="data-transfer-file-input"
            type="file"
            accept=".json,.zip,application/json,application/zip"
            aria-label="Choose conversation export"
            onChange={(event) => void inspectFile(event)}
          />
          <button
            ref={selectButtonRef}
            type="button"
            className="data-transfer-file-button"
            disabled={busy}
            onClick={() => fileInputRef.current?.click()}
          >
            {busy ? "Inspecting…" : "Choose file"}
          </button>
          {selectedFileName && (
            <span className="data-transfer-file-name">{selectedFileName}</span>
          )}

          <fieldset className="data-transfer-mode">
            <legend>Import behavior</legend>
            <label>
              <input
                type="radio"
                name="data-transfer-mode"
                value="merge"
                checked={mode === "merge"}
                onChange={() => {
                  setMode("merge");
                  setConfirmReplace(false);
                  setConfirmLoss(false);
                }}
              />
              <span>
                <strong>Merge</strong>
                Keep current data and add imported items. Matching IDs are
                copied under new IDs; current plugin settings win.
              </span>
            </label>
            <label>
              <input
                type="radio"
                name="data-transfer-mode"
                value="replace"
                checked={mode === "replace"}
                onChange={() => {
                  setMode("replace");
                  setConfirmReplace(false);
                  setConfirmLoss(false);
                }}
              />
              <span>
                <strong>Replace</strong>
                A workspace backup replaces chats, Library items, projects,
                schedules, plugin settings, and custom GPTs. Chat-only imports
                replace chats only.
              </span>
            </label>
          </fieldset>

          {preview && (
            <>
              <dl className="data-transfer-preview" aria-label="Import preview">
                <div>
                  <dt>Source</dt>
                  <dd>{preview.source === "chatgpt" ? "ChatGPT" : "CheapLCL"}</dd>
                </div>
                <div>
                  <dt>Chats</dt>
                  <dd>{preview.conversationCount.toLocaleString()}</dd>
                </div>
                <div>
                  <dt>Messages</dt>
                  <dd>{preview.messageCount.toLocaleString()}</dd>
                </div>
                <div>
                  <dt>User / assistant</dt>
                  <dd>
                    {preview.userMessageCount.toLocaleString()} /{" "}
                    {preview.assistantMessageCount.toLocaleString()}
                  </dd>
                </div>
              </dl>
              {preview.includesWorkspace && (
                <dl
                  className="data-transfer-workspace-preview"
                  aria-label="Workspace import preview"
                >
                  <div>
                    <dt>Projects</dt>
                    <dd>{preview.projectCount.toLocaleString()}</dd>
                  </div>
                  <div>
                    <dt>Library</dt>
                    <dd>{preview.libraryItemCount.toLocaleString()}</dd>
                  </div>
                  <div>
                    <dt>Scheduled</dt>
                    <dd>{preview.scheduledTaskCount.toLocaleString()}</dd>
                  </div>
                  <div>
                    <dt>Run history</dt>
                    <dd>{preview.scheduledRunCount.toLocaleString()}</dd>
                  </div>
                  <div>
                    <dt>Plugin states</dt>
                    <dd>{preview.pluginStateCount.toLocaleString()}</dd>
                  </div>
                  <div>
                    <dt>Custom GPTs</dt>
                    <dd>{preview.customGptCount.toLocaleString()}</dd>
                  </div>
                </dl>
              )}
              {preview.warnings.length > 0 && (
                <ul className="data-transfer-warnings" aria-label="Import limitations">
                  {preview.warnings.map((warning) => (
                    <li key={warning}>{warning}</li>
                  ))}
                </ul>
              )}
            </>
          )}

          {error && (
            <p className="data-transfer-error" role="alert">
              {error}
            </p>
          )}

          {confirmReplace ? (
            <div className="data-transfer-confirm" role="alert">
              <p>
                {preview?.includesWorkspace
                  ? "This replaces the complete local CheapLCL workspace, including chats, files, projects, schedules, plugin settings, and custom GPTs."
                  : "This file contains chats only. It replaces every current local chat, while workspace items remain unchanged."}{" "}
                Export a backup first if you may need to restore the current
                data.
              </p>
              {preview && preview.lossWarnings.length > 0 && (
                <>
                  <strong className="data-transfer-confirm__warning-title">
                    The inspected backup contains records that cannot be
                    restored:
                  </strong>
                  <ul className="data-transfer-confirm__warnings">
                    {preview.lossWarnings.map((warning) => (
                      <li key={warning}>{warning}</li>
                    ))}
                  </ul>
                  <label className="data-transfer-confirm__acknowledgement">
                    <input
                      type="checkbox"
                      checked={confirmLoss}
                      onChange={(event) => {
                        setConfirmLoss(event.target.checked);
                        setError("");
                      }}
                    />
                    <span>
                      I understand these records or links will not be restored.
                    </span>
                  </label>
                </>
              )}
              <div>
                <button
                  type="button"
                  className="data-transfer-secondary-button"
                  disabled={busy}
                  onClick={() => setConfirmReplace(false)}
                >
                  Keep current data
                </button>
                <button
                  type="button"
                  className="data-transfer-primary-button"
                  disabled={
                    busy ||
                    Boolean(
                      preview?.lossWarnings.length && !confirmLoss,
                    )
                  }
                  onClick={() => void commitImport()}
                >
                  {busy ? "Working…" : "Confirm replace"}
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="data-transfer-primary-button"
              disabled={!preview || busy}
              onClick={() => void commitImport()}
            >
              {busy
                ? "Working…"
                : mode === "replace"
                  ? preview?.includesWorkspace
                    ? "Replace workspace"
                    : "Replace chats"
                  : "Import data"}
            </button>
          )}
        </section>

        <section
          className="data-transfer-section data-transfer-section--export"
          aria-labelledby="export-conversations-title"
        >
          <div>
            <h3 id="export-conversations-title">Export CheapLCL data</h3>
            <p>
              Download a versioned JSON backup containing chats, Library items,
              projects, schedules and run history, plugin settings, sites, and
              custom GPTs.
            </p>
          </div>
          <button
            type="button"
            className="data-transfer-secondary-button"
            onClick={downloadExport}
          >
            Export
          </button>
        </section>

        <footer className="data-transfer-dialog__footer">
          <button
            type="button"
            className="data-transfer-done-button"
            onClick={onClose}
          >
            Done
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
