import assert from "node:assert/strict";
import test from "node:test";
import { readProjectFile } from "./helpers/source-tree.mjs";

test("LibraryView exposes complete local asset workflows", async () => {
  const source = await readProjectFile("app/components/LibraryView.tsx");

  assert.match(source, /export type LibraryViewProps/);
  assert.match(source, /assets:\s*LibraryAsset\[\]/);
  assert.match(source, /onAddAsset:/);
  assert.match(source, /onUpdateAsset:/);
  assert.match(source, /onDeleteAsset:/);
  assert.match(source, /type="file"/);
  assert.match(source, /multiple/);
  assert.match(source, /readAsDataURL/);
  assert.match(source, /file\.text\(\)/);
  assert.match(source, /new Blob/);
  assert.match(source, /anchor\.download/);
  assert.match(source, /Create a note/);
  assert.match(source, /Rename item/);
  assert.match(source, /Delete item\?/);
  assert.match(source, /Grid view/);
  assert.match(source, /List view/);
  assert.match(source, /All/);
  assert.match(source, /Images/);
  assert.match(source, /Documents/);
  assert.match(source, /createPortal/);
  assert.match(source, /useFocusTrap/);
  assert.match(source, /aria-modal="true"/);
});

test("ProjectsView exposes searchable CRUD and project entry", async () => {
  const source = await readProjectFile("app/components/ProjectsView.tsx");

  assert.match(source, /export type ProjectsViewProps/);
  assert.match(source, /projects:\s*Project\[\]/);
  assert.match(source, /onAddProject:/);
  assert.match(source, /onUpdateProject:/);
  assert.match(source, /onDeleteProject:/);
  assert.match(source, /onOpenProject:/);
  assert.match(source, /Search projects/);
  assert.match(source, /role="tablist"/);
  assert.match(source, /ArrowLeft/);
  assert.match(source, /ArrowRight/);
  assert.match(source, /Create project/);
  assert.match(source, /Copenhagen Trip/);
  assert.match(source, /Default memory/);
  assert.match(source, /Edit project/);
  assert.match(source, /Delete project\?/);
  assert.match(source, /onOpenProject\(project\.id\)/);
  assert.match(source, /createPortal/);
  assert.match(source, /useFocusTrap/);
  assert.match(source, /aria-modal="true"/);
});

test("workspace views keep isolated responsive hover and focus styling", async () => {
  const styles = await readProjectFile(
    "app/styles/workspace-library-projects.css",
  );

  assert.match(styles, /\.workspace-view\s*\{/);
  assert.match(styles, /width:\s*min\(856px,\s*100%\)/);
  assert.match(
    styles,
    /\.workspace-dialog--project-create[\s\S]*?width:\s*min\(512px,[\s\S]*?height:\s*min\(264px,/,
  );
  assert.match(styles, /\.library-assets--grid/);
  assert.match(styles, /\.library-assets--list/);
  assert.match(styles, /\.project-grid/);
  assert.match(styles, /\.workspace-dialog-backdrop/);
  assert.match(styles, /\.workspace-dialog/);
  assert.match(styles, /:focus-visible/);
  assert.match(styles, /:focus-within/);
  assert.match(styles, /@media \(max-width:\s*620px\)/);
  assert.match(styles, /@media \(prefers-reduced-motion:\s*reduce\)/);
});
