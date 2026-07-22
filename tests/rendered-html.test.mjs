import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import test from "node:test";

const projectRoot = new URL("../", import.meta.url);

async function render(pathname = "/") {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request(`http://localhost${pathname}`, {
      headers: { accept: "text/html" },
    }),
    {
      ASSETS: {
        fetch: async () => new Response("Not found", { status: 404 }),
      },
    },
    {
      waitUntil() {},
      passThroughOnException() {},
    },
  );
}

test("server-renders the Aristo research workspace", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<title>Aristo — Local Research, Thoughtfully Done<\/title>/i);
  assert.match(html, /Welcome, I am Aristo\./);
  assert.match(html, /Let(?:&#x27;|&apos;|')s research\./);
  assert.doesNotMatch(html, /Private by design|Ask a question, choose how deeply/i);
  assert.match(html, /New Research/);
  assert.doesNotMatch(html, /codex-preview|SkeletonPreview|Your site is taking shape/i);
});

test("ships the requested local research capabilities without starter residue", async () => {
  const [page, layout, app, css, api, vite, packageJson] = await Promise.all([
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/layout.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/AristoApp.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/globals.css", import.meta.url), "utf8"),
    readFile(new URL("../app/api/ollama/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../vite.config.ts", import.meta.url), "utf8"),
    readFile(new URL("../package.json", import.meta.url), "utf8"),
  ]);

  assert.match(page, /<AristoApp \/>/);
  assert.match(layout, /Local Research, Thoughtfully Done/);
  assert.match(app, /"Instant"/);
  assert.match(app, /"24 hours"/);
  assert.match(app, /"Continuous"/);
  assert.match(app, /"PDF"/);
  assert.match(app, /"DOCX"/);
  assert.match(app, /"XLSX"/);
  assert.match(app, /"PPTX"/);
  assert.match(app, /Research activity/);
  assert.match(app, /Building the first evidence-led brief/);
  assert.match(app, /createResearchArtifact/);
  assert.match(app, /createResearchFilename/);
  assert.doesNotMatch(app, /topic\.slice\(0, 58\)/);
  assert.match(css, /"Times New Roman"/);
  assert.match(css, /aristo-binary-portrait\.png/);
  assert.match(css, /activity-sheen/);
  assert.match(css, /border-radius:\s*0\s*!important/);
  assert.match(api, /127\.0\.0\.1:11434/);
  assert.match(api, /\[::1\]:11434/);
  assert.match(api, /num_gpu:\s*-1/);
  assert.match(api, /withGpuSlot/);
  assert.match(api, /previousDraft/);
  assert.match(vite, /nvidia-smi/);
  assert.doesNotMatch(packageJson, /react-loading-skeleton/);

  await assert.doesNotReject(
    access(new URL("../public/aristo-binary-portrait.png", import.meta.url)),
  );
  await assert.rejects(access(new URL("../app/_sites-preview", import.meta.url)));
  await assert.doesNotReject(access(projectRoot));
});
