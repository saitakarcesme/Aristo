import assert from "node:assert/strict";
import test from "node:test";

// @ts-expect-error Node's strip-types loader requires an explicit TypeScript extension.
import { createResearchArtifact, createResearchFilename, parseResearchMarkdown, toPlainResearchText } from "../app/lib/research-export.ts";

const SAMPLE = `# Evidence review

This has **strong evidence**, [a source](https://example.com), and \`inline code\`.

- First finding
- Second finding

1. Verify the sample
2. Compare the result

| Benchmark | Score |
| :--- | ---: |
| Alpha | 92 |
| Beta | 87 |

> Treat small samples cautiously.

---

\`\`\`txt
raw but deliberate
\`\`\`
`;

test("structured parser recognizes research document blocks", () => {
  const blocks = parseResearchMarkdown(SAMPLE);
  assert.deepEqual(
    blocks.map((block) => block.type),
    ["heading", "paragraph", "list", "list", "table", "quote", "rule", "code"],
  );

  const table = blocks.find((block) => block.type === "table");
  assert.ok(table && table.type === "table");
  assert.deepEqual(table.alignments, ["left", "right"]);
  assert.equal(table.rows.length, 2);
});

test("plain renderer removes Markdown controls without losing content", () => {
  const plain = toPlainResearchText(SAMPLE);
  assert.match(plain, /strong evidence/);
  assert.match(plain, /a source/);
  assert.match(plain, /Benchmark\s+\| Score/);
  assert.doesNotMatch(plain, /\*\*|\[[^\]]+\]\(|`inline code`/);
});

test("filename helper is bounded, Turkish-safe, and protects reserved names", () => {
  assert.equal(createResearchFilename("Çığ Şöleni", "PDF"), "cig-soleni.pdf");
  assert.equal(createResearchFilename("CON", "txt"), "aristo-con.txt");
  const long = createResearchFilename("A very long title ".repeat(20), "DOCX");
  assert.ok(long.length <= 89);
  assert.match(long, /\.docx$/);
});

test("text artifacts retain an untruncated long title", async () => {
  const title = "A complete and intentionally long research title ".repeat(6).trim();
  const artifact = await createResearchArtifact({
    title,
    content: SAMPLE,
    format: "TXT",
    model: "local-model",
    duration: "1 hour",
    createdAt: "2026-07-22T10:00:00Z",
  });
  assert.equal(artifact.mimeType, "text/plain;charset=utf-8");
  assert.ok((await artifact.blob.text()).startsWith(title));
});
