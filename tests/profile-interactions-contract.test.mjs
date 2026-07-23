import assert from "node:assert/strict";
import test from "node:test";
import { readProjectFile } from "./helpers/source-tree.mjs";

test("profile activity supports compact daily and weekly token inspection", async () => {
  const [profile, styles] = await Promise.all([
    readProjectFile("app/components/ProfileView.tsx"),
    readProjectFile("app/styles/profile.css"),
  ]);

  assert.match(profile, /type ActivityPeriod = "daily" \| "weekly"/);
  assert.match(profile, /aria-pressed=\{period === "daily"\}/);
  assert.match(profile, /aria-pressed=\{period === "weekly"\}/);
  assert.match(profile, /week\.days\.reduce\(/);
  assert.match(profile, /role="tooltip"/);
  assert.match(profile, /useLayoutEffect\(/);
  assert.match(profile, /window\.innerWidth/);
  assert.match(profile, /tabIndex=\{!day\.future && day\.tokens > 0 \? 0 : -1\}/);
  assert.match(profile, /onMouseEnter=/);
  assert.match(profile, /onFocus=/);

  assert.match(styles, /\.profile-view__inner\s*\{[\s\S]*?width:\s*min\(1120px,\s*100%\)/);
  assert.match(styles, /\.profile-identity__avatar\s*\{[\s\S]*?width:\s*72px/);
  assert.match(styles, /\.profile-identity h1\s*\{[\s\S]*?font-size:\s*26px/);
  assert.match(styles, /\.token-summary\s*\{[\s\S]*?min-height:\s*100px/);
  assert.match(styles, /\.token-summary dd\s*\{[\s\S]*?font-size:\s*24px/);
  assert.match(styles, /\.token-summary dt\s*\{[\s\S]*?font-size:\s*15px/);
  assert.match(styles, /\.token-activity__tooltip\s*\{[\s\S]*?position:\s*fixed/);
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\)/);
});

test("sidebar divider and OpenAI Sans brand face remain continuous and exact", async () => {
  const [sidebar, tokens] = await Promise.all([
    readProjectFile("app/styles/sidebar.css"),
    readProjectFile("app/styles/tokens.css"),
  ]);

  assert.match(sidebar, /\.sidebar::after\s*\{[\s\S]*?right:\s*0/);
  assert.match(sidebar, /\.sidebar::after\s*\{[\s\S]*?z-index:\s*5/);
  assert.match(sidebar, /\.brand-name\s*\{[\s\S]*?font-family:\s*"OpenAI Sans"/);
  assert.match(sidebar, /\.brand-name\s*\{[\s\S]*?font-size:\s*18px/);
  assert.match(sidebar, /\.brand-name\s*\{[\s\S]*?font-weight:\s*600/);
  assert.match(sidebar, /\.brand-name\s*\{[\s\S]*?line-height:\s*26px/);
  assert.match(
    tokens,
    /https:\/\/cdn\.openai\.com\/common\/fonts\/openai-sans\/v4\/OpenAISans-Semibold\.woff2/,
  );
});
