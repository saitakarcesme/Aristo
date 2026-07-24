"use client";
/* eslint-disable @next/next/no-img-element */

import { Download, ExternalLink } from "lucide-react";
import { useRef, useState } from "react";
import { FileIcon, TrashIcon } from "../icons";
import {
  libraryAssetDownloadBlob,
  sanitizeLibraryAssetDataUrl,
} from "../lib/library-asset-security";
import { planProjectFileStorage } from "../lib/project-asset-security";
import type { Conversation } from "../lib/types";
import type {
  LibraryAsset,
  NewLibraryAsset,
  Project,
  ProjectChanges,
} from "../lib/workspace-types";

type ProjectDetailViewProps = {
  project: Project;
  conversations: Conversation[];
  assets: LibraryAsset[];
  onBack: () => void;
  onUpdate: (changes: ProjectChanges) => void;
  onDelete: () => void;
  onNewChat: () => void;
  onOpenConversation: (conversationId: string) => void;
  onAddAsset: (asset: Omit<NewLibraryAsset, "id">) => void;
  onDeleteAsset: (assetId: string) => void;
  onNotice: (message: string) => void;
};

function fileToDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(reader.error ?? new Error("File read failed."));
    reader.readAsDataURL(file);
  });
}

function fileToText(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(reader.error ?? new Error("File read failed."));
    reader.readAsText(file);
  });
}

function formatFileSize(size: number) {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function downloadAsset(asset: LibraryAsset, onNotice: (message: string) => void) {
  const blob = libraryAssetDownloadBlob(asset);
  if (!blob) {
    onNotice(`${asset.name} could not be downloaded safely.`);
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
}

function openAsset(asset: LibraryAsset, onNotice: (message: string) => void) {
  const blob = libraryAssetDownloadBlob(asset);
  if (!blob) {
    onNotice(`${asset.name} could not be opened safely.`);
    return;
  }
  const objectUrl = URL.createObjectURL(blob);
  window.open(objectUrl, "_blank", "noopener,noreferrer");
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
}

export function ProjectDetailView({
  project,
  conversations,
  assets,
  onBack,
  onUpdate,
  onDelete,
  onNewChat,
  onOpenConversation,
  onAddAsset,
  onDeleteAsset,
  onNotice,
}: ProjectDetailViewProps) {
  const [name, setName] = useState(project.name);
  const [description, setDescription] = useState(project.description);
  const [instructions, setInstructions] = useState(project.instructions);
  const [memoryMode, setMemoryMode] = useState<"default" | "project-only">(
    project.memoryMode ?? "default",
  );
  const [confirmDelete, setConfirmDelete] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const save = () => {
    const cleanName = name.replace(/\s+/g, " ").trim();
    if (!cleanName) {
      setName(project.name);
      onNotice("Project name cannot be empty.");
      return;
    }
    onUpdate({
      name: cleanName.slice(0, 80),
      description: description.trim(),
      instructions: instructions.trim(),
      memoryMode,
    });
    onNotice("Project saved.");
  };

  const addFiles = async (files: File[]) => {
    for (const file of files) {
      try {
        const plan = planProjectFileStorage(file);
        const content =
          plan.storage === "content" ? await fileToText(file) : undefined;
        const rawDataUrl =
          plan.storage === "data-url" ? await fileToDataUrl(file) : undefined;
        const dataUrl =
          rawDataUrl === undefined
            ? undefined
            : sanitizeLibraryAssetDataUrl({
                kind: plan.kind,
                mimeType: plan.mimeType,
                size: file.size,
                dataUrl: rawDataUrl,
              });
        if (plan.storage === "data-url" && dataUrl === undefined) {
          throw new Error(`${file.name} could not be validated safely.`);
        }
        onAddAsset({
          name: file.name,
          kind: plan.kind,
          mimeType: plan.mimeType,
          size: file.size,
          projectId: project.id,
          ...(content === undefined ? {} : { content }),
          ...(dataUrl === undefined ? {} : { dataUrl }),
        });
      } catch (error) {
        onNotice(
          error instanceof Error
            ? error.message
            : `${file.name} could not be added.`,
        );
      }
    }
  };

  return (
    <main id="main" className="workspace-view project-detail-view">
      <div className="workspace-view__inner">
        <button className="workspace-back-button" type="button" onClick={onBack}>
          <span aria-hidden="true">‹</span>
          Projects
        </button>

        <div className="project-detail-view__heading">
          <div className="project-detail-view__folder" aria-hidden="true">
            <FileIcon size={24} />
          </div>
          <div>
            <h1>{project.name}</h1>
            <p>Chats, files, and instructions stay together in this project.</p>
          </div>
          <button className="workspace-primary-button" type="button" onClick={onNewChat}>
            New chat
          </button>
        </div>

        <section className="project-settings-card" aria-labelledby="project-settings-title">
          <div className="workspace-section-heading">
            <div>
              <h2 id="project-settings-title">Project settings</h2>
              <p>These instructions are included with every project chat.</p>
            </div>
            <button className="workspace-secondary-button" type="button" onClick={save}>
              Save
            </button>
          </div>
          <label>
            <span>Name</span>
            <input value={name} maxLength={80} onChange={(event) => setName(event.target.value)} />
          </label>
          <label>
            <span>Description</span>
            <textarea
              value={description}
              rows={2}
              onChange={(event) => setDescription(event.target.value)}
            />
          </label>
          <label>
            <span>Instructions</span>
            <textarea
              value={instructions}
              rows={5}
              placeholder="Tell CheapLCL how to help in this project"
              onChange={(event) => setInstructions(event.target.value)}
            />
          </label>
          <label>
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
        </section>

        <section className="project-detail-section" aria-labelledby="project-files-title">
          <div className="workspace-section-heading">
            <div>
              <h2 id="project-files-title">Files</h2>
              <p>Text files are supplied as context to project conversations.</p>
            </div>
            <button
              className="workspace-secondary-button"
              type="button"
              onClick={() => fileInputRef.current?.click()}
            >
              Add files
            </button>
            <input
              ref={fileInputRef}
              className="sr-only"
              type="file"
              multiple
              onChange={(event) => {
                void addFiles(Array.from(event.target.files ?? []));
                event.target.value = "";
              }}
            />
          </div>
          {assets.length ? (
            <ul className="project-file-list">
              {assets.map((asset) => {
                const safeDataUrl = sanitizeLibraryAssetDataUrl(asset);
                const hasSafeBytes =
                  typeof asset.content === "string" ||
                  safeDataUrl !== undefined;
                return (
                  <li key={asset.id}>
                    {asset.kind === "image" && safeDataUrl ? (
                      <img src={safeDataUrl} alt="" />
                    ) : (
                      <FileIcon size={18} />
                    )}
                    <span>
                      <strong>{asset.name}</strong>
                      <small>
                        {formatFileSize(asset.size)}
                        {asset.content !== undefined
                          ? " · Included in context"
                          : hasSafeBytes
                            ? " · Saved locally"
                            : " · Unavailable"}
                      </small>
                    </span>
                    <div className="project-file-list__actions">
                      {hasSafeBytes && (
                        <>
                          <button
                            type="button"
                            onClick={() => openAsset(asset, onNotice)}
                            aria-label={`Open ${asset.name}`}
                            title="Open file"
                          >
                            <ExternalLink size={16} />
                          </button>
                          <button
                            type="button"
                            onClick={() => downloadAsset(asset, onNotice)}
                            aria-label={`Download ${asset.name}`}
                            title="Download file"
                          >
                            <Download size={16} />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        aria-label={`Remove ${asset.name}`}
                        title="Remove file"
                        onClick={() => onDeleteAsset(asset.id)}
                      >
                        <TrashIcon size={17} />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="workspace-empty-copy">No files in this project.</p>
          )}
        </section>

        <section className="project-detail-section" aria-labelledby="project-chats-title">
          <div className="workspace-section-heading">
            <div>
              <h2 id="project-chats-title">Chats</h2>
              <p>{conversations.length} project conversations</p>
            </div>
          </div>
          {conversations.length ? (
            <ul className="project-chat-list">
              {conversations.map((conversation) => (
                <li key={conversation.id}>
                  <button type="button" onClick={() => onOpenConversation(conversation.id)}>
                    <span>{conversation.title}</span>
                    <time dateTime={new Date(conversation.updatedAt).toISOString()}>
                      {new Intl.DateTimeFormat("en", {
                        month: "short",
                        day: "numeric",
                      }).format(conversation.updatedAt)}
                    </time>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="workspace-empty-copy">Start a chat to use this project’s context.</p>
          )}
        </section>

        <section className="project-danger-zone" aria-labelledby="project-danger-title">
          <div>
            <h2 id="project-danger-title">Delete project</h2>
            <p>Chats remain in your history; project files return to the Library.</p>
          </div>
          {confirmDelete ? (
            <div className="project-danger-zone__confirm">
              <button type="button" onClick={() => setConfirmDelete(false)}>Cancel</button>
              <button type="button" className="is-danger" onClick={onDelete}>Delete</button>
            </div>
          ) : (
            <button type="button" className="is-danger" onClick={() => setConfirmDelete(true)}>
              Delete project
            </button>
          )}
        </section>
      </div>
    </main>
  );
}
