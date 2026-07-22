import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import test from "node:test";
import ExcelJS from "exceljs";
import JSZip from "jszip";

// @ts-expect-error Node's strip-types loader requires an explicit TypeScript extension.
import { createResearchArtifact, type ResearchArtifactFormat } from "../app/lib/research-export.ts";

const TITLE =
  "A deliberately long, untruncated benchmark review title covering methodology, contradictory results, hardware variables, and evidence quality across local language models";
const CONTENT = `## Executive summary

The **central finding** is that benchmark scores need context. See [the methodology](https://example.com/methodology) and treat \`single-run\` results cautiously.

### Key findings

- Hardware and quantization change the result.
- Confidence intervals matter more than a single rank.

1. Verify the benchmark protocol.
2. Compare like-for-like configurations.

| Benchmark | Model A | Model B | Interpretation |
| :--- | ---: | ---: | :--- |
| Reasoning | 78.4 | 81.2 | Model B leads within this setup. |
| Coding | 84.1 | 82.9 | Model A leads, but variance is unknown. |

> A benchmark is evidence, not a universal verdict.

---

## Recommendation

Re-run the tests locally and publish the complete configuration alongside the results.
`;

const ARTIFACT_INPUT = {
  title: TITLE,
  query: "Which benchmark differences are meaningful, and why?",
  content: CONTENT,
  model: "qwen-local",
  duration: "1 hour",
  elapsedSeconds: 3723,
  createdAt: "2026-07-22T10:00:00Z",
};

async function artifactBytes(format: ResearchArtifactFormat) {
  const artifact = await createResearchArtifact({ ...ARTIFACT_INPUT, format });
  return {
    artifact,
    bytes: new Uint8Array(await artifact.blob.arrayBuffer()),
  };
}

test("PDF serif assets are bundled locally with their open-font license", async () => {
  const fontDirectory = fileURLToPath(new URL("../public/fonts/", import.meta.url));
  for (const fileName of [
    "SourceSerif4-Regular.ttf",
    "SourceSerif4-Bold.ttf",
    "SourceSerif4-It.ttf",
    "SourceSerif4-BoldIt.ttf",
  ]) {
    const file = await stat(`${fontDirectory}${fileName}`);
    assert.ok(file.size > 150_000, `${fileName} should contain a real font program`);
  }
  const license = await readFile(`${fontDirectory}LICENSE-source-serif.md`, "utf8");
  assert.match(license, /SIL OPEN FONT LICENSE/i);
});

for (const format of ["PDF", "DOCX", "XLSX", "PPTX", "MD", "TXT"] as const) {
  test(`${format} artifact is generated in memory with a valid container signature`, async () => {
    const { artifact, bytes } = await artifactBytes(
      format satisfies ResearchArtifactFormat,
    );
    assert.ok(bytes.byteLength > 200, `${format} output should not be empty`);
    assert.match(artifact.filename, new RegExp(`\\.${format.toLowerCase()}$`));

    if (format === "PDF") {
      assert.equal(new TextDecoder().decode(bytes.slice(0, 4)), "%PDF");
    } else if (["DOCX", "XLSX", "PPTX"].includes(format)) {
      assert.equal(new TextDecoder().decode(bytes.slice(0, 2)), "PK");
    }
  });
}

test("XLSX preserves editorial styles, frozen panes, wrapping, and numeric data", async () => {
  const { bytes } = await artifactBytes("XLSX");
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(bytes as unknown as ExcelJS.Buffer);
  const summary = workbook.getWorksheet("Summary");
  const findings = workbook.getWorksheet("Findings");
  const data = workbook.getWorksheet("Data");
  assert.ok(summary && findings && data);
  assert.equal(summary.views[0]?.state, "frozen");
  assert.equal((summary.views[0] as { ySplit?: number })?.ySplit, 4);
  assert.equal((findings.views[0] as { ySplit?: number })?.ySplit, 1);
  assert.equal((data.views[0] as { ySplit?: number })?.ySplit, 1);
  assert.equal(summary.getCell("A1").font.name, "Times New Roman");
  assert.equal(summary.getCell("A1").font.bold, true);
  assert.equal(summary.getCell("A1").alignment.wrapText, true);
  assert.equal(summary.getCell("A1").fill.type, "pattern");
  assert.ok((summary.getRow(1).height ?? 0) >= 48);
  assert.equal(findings.getCell("D2").alignment.wrapText, true);
  const numericValues = data
    .getColumn(5)
    .values.filter((value) => typeof value === "number");
  assert.ok(numericValues.includes(78.4));
  assert.ok(numericValues.includes(81.2));
});

test("DOCX uses explicit renderer-safe DXA table geometry", async () => {
  const { bytes } = await artifactBytes("DOCX");
  const archive = await JSZip.loadAsync(bytes);
  const documentXml = await archive.file("word/document.xml")?.async("string");
  assert.ok(documentXml);
  assert.match(documentXml, /<w:tblW w:type="dxa" w:w="9746"\/>/);
  const gridWidths = Array.from(
    documentXml.matchAll(/<w:gridCol w:w="(\d+)"\/>/g),
    (match) => Number(match[1]),
  );
  assert.ok(gridWidths.length >= 4);
  assert.ok(gridWidths.every((width) => width > 100));
  assert.equal(
    gridWidths.slice(0, 4).reduce((total, width) => total + width, 0),
    9746,
  );
  assert.match(documentXml, /<w:tcW w:type="dxa" w:w="\d+"\/>/);
});

test("PPTX keeps readable typography, weighted columns, and live hyperlinks", async () => {
  const { bytes } = await artifactBytes("PPTX");
  const archive = await JSZip.loadAsync(bytes);
  const slidePaths = Object.keys(archive.files)
    .filter((path) => /^ppt\/slides\/slide\d+\.xml$/.test(path))
    .sort((left, right) => left.localeCompare(right, undefined, { numeric: true }));
  assert.ok(slidePaths.length >= 3);
  const contentSlides = await Promise.all(
    slidePaths.slice(1).map((path) => archive.file(path)!.async("string")),
  );
  assert.ok(contentSlides.every((xml) => xml.includes('sz="3500"')));
  assert.ok(contentSlides.some((xml) => xml.includes('sz="1800"')));
  assert.ok(contentSlides.some((xml) => xml.includes('sz="1600"')));
  const tableSlide = contentSlides.find((xml) => xml.includes("Interpretation"));
  assert.ok(tableSlide);
  const columnWidths = Array.from(
    tableSlide.matchAll(/<a:gridCol w="(\d+)"\/>/g),
    (match) => Number(match[1]),
  );
  assert.ok(new Set(columnWidths).size > 1);
  const relationshipFiles = Object.keys(archive.files).filter((path) =>
    /^ppt\/slides\/_rels\/slide\d+\.xml\.rels$/.test(path),
  );
  const relationships = (
    await Promise.all(
      relationshipFiles.map((path) => archive.file(path)!.async("string")),
    )
  ).join("\n");
  assert.match(relationships, /https:\/\/example\.com\/methodology/);
  const titles = contentSlides.map(
    (xml) => xml.match(/<a:t>(.*?)<\/a:t>/)?.[1] ?? "",
  );
  assert.equal(titles.filter((title) => title === "Executive summary").length, 1);
});
