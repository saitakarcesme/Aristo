import assert from "node:assert/strict";
import test from "node:test";
import { readProjectFile } from "./helpers/source-tree.mjs";

test("More menu destinations keep distinct local routes and views", async () => {
  const [routing, sidebar, app] = await Promise.all([
    readProjectFile("app/hooks/use-local-conversations.ts"),
    readProjectFile("app/components/Sidebar.tsx"),
    readProjectFile("app/CheapGPTApp.tsx"),
  ]);

  assert.match(routing, /pathname === "\/images"\) return "images"/);
  assert.match(routing, /pathname === "\/gpts"\) return "gpts"/);
  assert.match(routing, /pathname === "\/sites"\) return "sites"/);
  assert.doesNotMatch(routing, /\/images"\) return "library"/);
  assert.doesNotMatch(routing, /\/gpts"\) return "plugins"/);
  assert.doesNotMatch(routing, /\/sites"\) return "projects"/);
  assert.match(sidebar, /onImages=\{\(\) => navigateTo\("images"\)\}/);
  assert.match(sidebar, /onGpts=\{\(\) => navigateTo\("gpts"\)\}/);
  assert.match(sidebar, /onSites=\{\(\) => navigateTo\("sites"\)\}/);
  for (const view of ["images", "gpts", "sites"]) {
    assert.match(app, new RegExp(`activeView === "${view}"`));
  }
});

test("Images is a focused but complete local image library", async () => {
  const [library, app] = await Promise.all([
    readProjectFile("app/components/LibraryView.tsx"),
    readProjectFile("app/CheapGPTApp.tsx"),
  ]);

  assert.match(library, /initialFilter\?: LibraryFilter/);
  assert.match(library, /lockedToInitialFilter\?: boolean/);
  assert.match(library, /imageOnly/);
  assert.match(library, /file\.type\.startsWith\("image\/"\)/);
  assert.match(library, /accept=\{/);
  assert.match(library, /anchor\.download/);
  assert.match(library, /const previewUrl = sanitizeLibraryAssetDataUrl\(asset\)/);
  assert.match(library, /<img src=\{previewUrl\}/);
  assert.match(library, /onDeleteAsset\(dialog\.asset\.id\)/);
  assert.match(app, /title="Images"/);
  assert.match(app, /initialFilter="image"/);
  assert.match(app, /lockedToInitialFilter/);
});

test("GPTs has persistent custom assistants while Plugins keeps skill presets", async () => {
  const [gpts, plugins, app] = await Promise.all([
    readProjectFile("app/components/GPTsView.tsx"),
    readProjectFile("app/components/PluginsView.tsx"),
    readProjectFile("app/CheapGPTApp.tsx"),
  ]);

  assert.match(plugins, /initialSurface\?: PluginSurface/);
  assert.match(plugins, /initialSurface = "plugin"/);
  assert.match(plugins, /data-plugin-surface="skill"/);
  assert.match(gpts, /export type GPTsViewProps/);
  assert.match(gpts, /onAddCustomGpt:/);
  assert.match(gpts, /onUpdateCustomGpt:/);
  assert.match(gpts, /onDeleteCustomGpt:/);
  assert.match(gpts, /onUseCustomGpt\?/);
  assert.match(app, /<GPTsView/);
  assert.match(app, /customGpts=\{customGpts\}/);
  assert.match(app, /onUseCustomGpt=\{startCustomGptChat\}/);
});

test("Sites provides persistent HTML CRUD, explicitly trusted previews, and downloads", async () => {
  const [component, styles] = await Promise.all([
    readProjectFile("app/components/SitesView.tsx"),
    readProjectFile("app/styles/sites.css"),
  ]);

  assert.match(component, /export type SitesViewProps/);
  assert.match(component, /onAddAsset:/);
  assert.match(component, /onUpdateAsset:/);
  assert.match(component, /onDeleteAsset:/);
  assert.match(component, /mimeType: "text\/html"/);
  assert.match(component, /kind: "document" as const/);
  assert.match(component, /sandbox=""/);
  assert.match(component, /buildRestrictedSitePreviewDocument/);
  const cardPreview = component.slice(
    component.indexOf("{sites.map"),
    component.indexOf('<div className="site-card__body">'),
  );
  assert.doesNotMatch(
    cardPreview,
    /<iframe/,
    "opening Sites must not mount imported HTML in card thumbnails",
  );
  assert.match(cardPreview, /site-card__snapshot/);
  assert.equal(
    component.match(/sandbox="allow-scripts"/g)?.length,
    1,
    "interactive scripts must exist only in the confirmed preview branch",
  );
  assert.match(component, /type: "run-confirm"/);
  assert.match(component, /Run interactive preview/);
  assert.match(component, /I trust this site — run code/);
  assert.match(component, /Stop scripts/);
  assert.match(component, /referrerPolicy="no-referrer"/);
  assert.match(component, /srcDoc=\{/);
  assert.match(component, /URL\.createObjectURL/);
  assert.match(component, /anchor\.download/);
  assert.match(component, /Create a site/);
  assert.match(component, /Delete site\?/);
  assert.match(component, /createPortal/);
  assert.match(component, /useFocusTrap/);
  assert.match(styles, /\.sites-grid/);
  assert.match(styles, /\.sites-dialog--create/);
  assert.match(styles, /\.sites-editor__panes/);
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\)/);
});
