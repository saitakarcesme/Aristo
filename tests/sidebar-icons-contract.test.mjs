import assert from "node:assert/strict";
import test from "node:test";
import { readProjectFile } from "./helpers/source-tree.mjs";

test("sidebar uses the captured ChatGPT glyph geometry instead of Lucide substitutes", async () => {
  const [icons, sidebar, compose, profile] = await Promise.all([
    readProjectFile("app/icons/ChatGPTSidebarIcons.tsx"),
    readProjectFile("app/components/Sidebar.tsx"),
    readProjectFile("app/icons/ComposeIcon.tsx"),
    readProjectFile("app/components/ProfileRow.tsx"),
  ]);

  assert.doesNotMatch(sidebar, /from "lucide-react"/);
  assert.doesNotMatch(compose, /from "lucide-react"/);
  assert.doesNotMatch(profile, /\bCpuIcon\b/);

  for (const exactPathFragment of [
    "M10.993 2.904a8 8 0 0 1 6.122 13.146",
    "M6.804 15.133V4.867",
    "M6.95 2.668a3 3 0 0 1 1.763.574",
    "M10 5.834v3.994",
    "M12.524 12.192c1.803 1.946",
    "M4.167 8.501a1.499 1.499",
    "M15.025 2.668c1.02 0 1.92.663",
    "M6.835 4c-.451.004",
  ]) {
    assert.match(icons, new RegExp(exactPathFragment.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
});

test("sidebar icon boxes and profile geometry stay aligned with the reference", async () => {
  const [sidebar, styles, responsiveStyles] = await Promise.all([
    readProjectFile("app/components/Sidebar.tsx"),
    readProjectFile("app/styles/sidebar.css"),
    readProjectFile("app/styles/responsive.css"),
  ]);

  for (const component of [
    "SidebarLibraryIcon",
    "SidebarProjectsIcon",
    "SidebarScheduledIcon",
    "SidebarPluginsIcon",
    "SidebarMoreIcon",
  ]) {
    assert.match(sidebar, new RegExp(`<${component} size=\\{20\\}`));
  }

  assert.match(styles, /\.new-chat-button,[\s\S]*?gap:\s*6px/);
  assert.match(styles, /\.profile-footer\s*\{[\s\S]*?padding:\s*8px 0 6px/);
  assert.match(styles, /\.profile-row\s*\{[\s\S]*?height:\s*52px/);
  assert.match(styles, /\.profile-avatar\s*\{[\s\S]*?width:\s*24px/);
  assert.match(styles, /\.profile-device\s*\{[\s\S]*?margin-right:\s*10px/);
  assert.doesNotMatch(responsiveStyles, /Sait Akarçeşme · Local/);
  assert.match(responsiveStyles, /Sait Akarçeşme · Pro/);
});
