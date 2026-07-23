import type {
  LibraryAsset,
  LibraryAssetKind,
} from "./workspace-types.ts";

export const MAX_LIBRARY_ASSET_BYTES = 20 * 1024 * 1024;

const SAFE_IMAGE_DATA_MIME_TYPES = new Set([
  "image/avif",
  "image/bmp",
  "image/gif",
  "image/jpeg",
  "image/png",
  "image/vnd.microsoft.icon",
  "image/webp",
  "image/x-icon",
]);

const SAFE_DOCUMENT_DATA_MIME_TYPES = new Set([
  "application/msword",
  "application/octet-stream",
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

const BASE64_DATA_URL =
  /^data:([a-z0-9][a-z0-9.+-]*\/[a-z0-9][a-z0-9.+-]*);base64,([a-z0-9+/]*={0,2})$/i;

export function normalizeLibraryMimeType(value: string) {
  return value.trim().toLocaleLowerCase("en-US");
}

export function isSafeLibraryDataMimeType(
  kind: LibraryAssetKind,
  mimeType: string,
) {
  const normalized = normalizeLibraryMimeType(mimeType);
  if (kind === "image") return SAFE_IMAGE_DATA_MIME_TYPES.has(normalized);
  if (kind === "document") {
    return SAFE_DOCUMENT_DATA_MIME_TYPES.has(normalized);
  }
  return false;
}

function decodedBase64Size(value: string) {
  if (!value) return 0;
  if (value.length % 4 !== 0) return -1;
  const padding = value.endsWith("==") ? 2 : value.endsWith("=") ? 1 : 0;
  return (value.length / 4) * 3 - padding;
}

export type LibraryDataUrlCandidate = Pick<
  LibraryAsset,
  "kind" | "mimeType" | "size"
> & {
  dataUrl?: unknown;
};

export function sanitizeLibraryAssetDataUrl(
  asset: LibraryDataUrlCandidate,
) {
  if (typeof asset.dataUrl !== "string") return undefined;
  if (
    !Number.isSafeInteger(asset.size) ||
    asset.size < 0 ||
    asset.size > MAX_LIBRARY_ASSET_BYTES
  ) {
    return undefined;
  }

  const match = BASE64_DATA_URL.exec(asset.dataUrl);
  if (!match) return undefined;
  const mimeType = normalizeLibraryMimeType(match[1] ?? "");
  const payload = match[2] ?? "";
  if (
    mimeType !== normalizeLibraryMimeType(asset.mimeType) ||
    !isSafeLibraryDataMimeType(asset.kind, mimeType) ||
    decodedBase64Size(payload) !== asset.size
  ) {
    return undefined;
  }

  return `data:${mimeType};base64,${payload}`;
}

function decodeBase64(value: string) {
  try {
    const binary = globalThis.atob(value);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }
    return bytes;
  } catch {
    return null;
  }
}

export function libraryAssetDownloadBlob(asset: LibraryAsset) {
  if (asset.kind === "folder") return null;

  const dataUrl = sanitizeLibraryAssetDataUrl(asset);
  if (dataUrl) {
    const separator = dataUrl.indexOf(",");
    const bytes = decodeBase64(dataUrl.slice(separator + 1));
    if (!bytes) return null;
    return new Blob([bytes], {
      type: normalizeLibraryMimeType(asset.mimeType),
    });
  }

  if (asset.kind === "document" && typeof asset.content === "string") {
    return new Blob([asset.content], {
      type: "text/plain;charset=utf-8",
    });
  }

  return null;
}
