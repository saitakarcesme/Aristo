import assert from "node:assert/strict";
import test from "node:test";
import { readProjectFile } from "./helpers/source-tree.mjs";

test("ScheduledView exposes complete task editing and run history callbacks", async () => {
  const [component, styles] = await Promise.all([
    readProjectFile("app/components/ScheduledView.tsx"),
    readProjectFile("app/styles/workspace-scheduled-plugins.css"),
  ]);

  for (const callback of [
    "onCreateTask",
    "onUpdateTask",
    "onDeleteTask",
    "onToggleTask",
    "onRunTaskNow",
  ]) {
    assert.match(component, new RegExp(`${callback}:`));
  }
  assert.match(component, /"once", "daily", "weekly"/);
  assert.match(component, /Time zone/);
  assert.match(
    component,
    /Create one-time or recurring prompts\. They run while CheapLCL is\s+open\./,
  );
  assert.match(
    component,
    /Run automatically while CheapLCL is open\./,
  );
  assert.match(component, /placeholder="Schedule a task"/);
  assert.match(component, /aria-pressed=\{filter === "active"\}/);
  assert.match(component, /speechRecognitionConstructor\(\)/);
  assert.match(component, /openCreate\(event\.currentTarget, \{/);
  for (const suggestion of [
    "Daily brief",
    "Email monitor",
    "Warsaw tech, chess, and photo events",
    "Movies for script inspiration",
    "Java and SFML coding drills",
  ]) {
    assert.match(component, new RegExp(suggestion));
  }
  assert.doesNotMatch(
    component,
    /automatically (?:read|monitor)|access (?:your )?inbox/i,
  );
  assert.match(component, /Run history/);
  assert.match(component, /role="switch"/);
  assert.match(component, /useFocusTrap\(/);
  assert.match(component, /model: draft\.model \|\| undefined/);
  assert.match(component, /projectId: draft\.projectId \|\| undefined/);
  assert.match(component, /computeNextRun\(schedule, Date\.now\(\)\)/);
  assert.match(component, /sortedRuns\.map\(\(run\)/);
  assert.doesNotMatch(component, /sortedRuns\.slice\(/);
  assert.match(styles, /\.scheduled-card:hover/);
  assert.match(
    styles,
    /\.scheduled-composer\s*\{[\s\S]*?height: 52px;/,
  );
  assert.match(
    styles,
    /\.scheduled-view\s*\{[\s\S]*?scrollbar-gutter: auto;/,
  );
  assert.match(styles, /\.scheduled-suggestion:hover/);
  assert.match(
    styles,
    /\.sp-view__inner\s*\{[\s\S]*?width: min\(848px, 100%\);[\s\S]*?padding: 62px 40px 72px;/,
  );
  assert.match(
    styles,
    /\.plugin-search:focus-within\s*\{[\s\S]*?box-shadow:/,
  );
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\)/);
  assert.doesNotMatch(
    styles,
    /\.(?:scheduled-card|plugin-card):hover\s*\{[^}]*translateY/,
  );
  assert.doesNotMatch(
    styles,
    /\.workspace-(?:view|button|dialog|switch|search|segmented)/,
  );
});

test("PluginsView lists only working local tools and persistent skills", async () => {
  const component = await readProjectFile("app/components/PluginsView.tsx");
  const catalog = await readProjectFile("app/lib/plugin-catalog.ts");

  assert.match(component, /type PluginSource = "builtin" \| "local"/);
  assert.doesNotMatch(component, /oauth-required|OAuth setup required/);
  assert.doesNotMatch(catalog, /external-|oauth-required/);
  assert.doesNotMatch(component, /onConnectPlugin:/);
  assert.match(component, /onSetInstalled:/);
  assert.match(component, /onSetEnabled:/);
  assert.match(component, /role="tablist"/);
  assert.match(component, /role="tab"/);
  assert.match(component, /aria-controls="extensions-panel"/);
  assert.match(component, /handleSurfaceTabsKeyDown/);
  assert.match(component, /Search \{surface/);
  assert.match(component, /const includedTool/);
  assert.match(component, /Included/);
  assert.match(component, /event\.key === "Escape"/);
});
