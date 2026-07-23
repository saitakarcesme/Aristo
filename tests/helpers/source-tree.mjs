import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const projectRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);

export async function readProjectFile(relativePath) {
  return readFile(path.join(projectRoot, relativePath), "utf8");
}

export async function readSourceTree(directory = "app") {
  const root = path.join(projectRoot, directory);
  const values = [];
  async function visit(current) {
    for (const entry of await readdir(current, { withFileTypes: true })) {
      const resolved = path.join(current, entry.name);
      if (entry.isDirectory()) await visit(resolved);
      else if (/\.(?:ts|tsx|css)$/.test(entry.name)) {
        values.push({
          path: path.relative(projectRoot, resolved).replaceAll("\\", "/"),
          source: await readFile(resolved, "utf8"),
        });
      }
    }
  }
  await visit(root);
  return values;
}
