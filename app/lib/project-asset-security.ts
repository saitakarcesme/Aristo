import {
  isSafeLibraryDataMimeType,
  MAX_LIBRARY_ASSET_BYTES,
  normalizeLibraryMimeType,
} from "./library-asset-security.ts";
import type { LibraryAssetKind } from "./workspace-types.ts";

export const MAX_PROJECT_TEXT_BYTES = 2 * 1024 * 1024;

const TEXT_FILE_EXTENSIONS = new Set([
  "c",
  "cpp",
  "cs",
  "css",
  "csv",
  "go",
  "h",
  "hpp",
  "html",
  "java",
  "js",
  "json",
  "jsx",
  "log",
  "md",
  "mjs",
  "py",
  "rb",
  "rs",
  "sql",
  "svg",
  "toml",
  "ts",
  "tsx",
  "txt",
  "xml",
  "yaml",
  "yml",
]);

export type ProjectFileDescriptor = {
  name: string;
  size: number;
  type: string;
};

export type ProjectFileStoragePlan = {
  kind: Exclude<LibraryAssetKind, "folder">;
  mimeType: string;
  storage: "content" | "data-url";
};

function isTextFile(name: string, mimeType: string) {
  if (
    mimeType.startsWith("text/") ||
    mimeType === "application/json" ||
    mimeType === "application/xml" ||
    mimeType === "application/javascript"
  ) {
    return true;
  }
  const extension = name.split(".").at(-1)?.toLocaleLowerCase("en-US") ?? "";
  return TEXT_FILE_EXTENSIONS.has(extension);
}

export function planProjectFileStorage(
  file: ProjectFileDescriptor,
): ProjectFileStoragePlan {
  if (
    !Number.isSafeInteger(file.size) ||
    file.size < 0 ||
    file.size > MAX_LIBRARY_ASSET_BYTES
  ) {
    throw new Error(`${file.name} is larger than the 20 MB project limit.`);
  }

  const mimeType = normalizeLibraryMimeType(
    file.type || "application/octet-stream",
  );
  const kind = mimeType.startsWith("image/") ? "image" : "document";

  if (kind === "document" && isTextFile(file.name, mimeType)) {
    if (file.size > MAX_PROJECT_TEXT_BYTES) {
      throw new Error(
        `${file.name} is larger than the 2 MB project text limit.`,
      );
    }
    return { kind, mimeType, storage: "content" };
  }

  if (!isSafeLibraryDataMimeType(kind, mimeType)) {
    throw new Error(`${file.name} uses an unsupported file format.`);
  }

  return { kind, mimeType, storage: "data-url" };
}
