import type { Content, TDocumentDefinitions } from "pdfmake/interfaces";
import type { Worksheet } from "exceljs";

export const RESEARCH_ARTIFACT_FORMATS = [
  "PDF",
  "DOCX",
  "XLSX",
  "PPTX",
  "MD",
  "TXT",
] as const;

export type ResearchArtifactFormat = (typeof RESEARCH_ARTIFACT_FORMATS)[number];

export interface ResearchArtifactInput {
  title: string;
  content: string;
  format: ResearchArtifactFormat | Lowercase<ResearchArtifactFormat>;
  query?: string;
  model?: string;
  duration?: string;
  createdAt?: Date | string | number;
  elapsedSeconds?: number;
}

export interface ResearchArtifact {
  blob: Blob;
  filename: string;
  mimeType: string;
}

export interface ResearchInlineSpan {
  text: string;
  bold?: boolean;
  italic?: boolean;
  code?: boolean;
  strike?: boolean;
  href?: string;
}

export interface ResearchHeadingBlock {
  type: "heading";
  level: number;
  content: ResearchInlineSpan[];
}

export interface ResearchParagraphBlock {
  type: "paragraph";
  content: ResearchInlineSpan[];
}

export interface ResearchListItem {
  level: number;
  content: ResearchInlineSpan[];
}

export interface ResearchListBlock {
  type: "list";
  ordered: boolean;
  start: number;
  items: ResearchListItem[];
}

export type ResearchTableAlignment = "left" | "center" | "right";

export interface ResearchTableBlock {
  type: "table";
  headers: ResearchInlineSpan[][];
  rows: ResearchInlineSpan[][][];
  alignments: ResearchTableAlignment[];
}

export interface ResearchQuoteBlock {
  type: "quote";
  content: ResearchInlineSpan[];
}

export interface ResearchRuleBlock {
  type: "rule";
}

export interface ResearchCodeBlock {
  type: "code";
  language?: string;
  text: string;
}

export type ResearchMarkdownBlock =
  | ResearchHeadingBlock
  | ResearchParagraphBlock
  | ResearchListBlock
  | ResearchTableBlock
  | ResearchQuoteBlock
  | ResearchRuleBlock
  | ResearchCodeBlock;

const MIME_TYPES: Record<ResearchArtifactFormat, string> = {
  PDF: "application/pdf",
  DOCX: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  XLSX: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  PPTX: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  MD: "text/markdown;charset=utf-8",
  TXT: "text/plain;charset=utf-8",
};

const EXTENSIONS: Record<ResearchArtifactFormat, string> = {
  PDF: "pdf",
  DOCX: "docx",
  XLSX: "xlsx",
  PPTX: "pptx",
  MD: "md",
  TXT: "txt",
};

const WINDOWS_RESERVED_NAMES = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;

function normalizeFormat(
  format: ResearchArtifactInput["format"],
): ResearchArtifactFormat {
  const normalized = format.toUpperCase() as ResearchArtifactFormat;
  if (!RESEARCH_ARTIFACT_FORMATS.includes(normalized)) {
    throw new Error(`Unsupported research artifact format: ${format}`);
  }
  return normalized;
}

function cleanInlineSource(source: string): string {
  return source
    .replace(/<br\s*\/?\s*>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\\([\\`*_[\]{}()#+\-.!|>~])/g, "$1");
}

function safeHref(value: string): string | undefined {
  const href = value.trim();
  return /^(?:https?:\/\/|mailto:)/i.test(href) ? href : undefined;
}

function appendInlineSpan(
  target: ResearchInlineSpan[],
  span: ResearchInlineSpan,
): void {
  if (!span.text) return;
  const previous = target.at(-1);
  if (
    previous &&
    previous.bold === span.bold &&
    previous.italic === span.italic &&
    previous.code === span.code &&
    previous.strike === span.strike &&
    previous.href === span.href
  ) {
    previous.text += span.text;
    return;
  }
  target.push(span);
}

function withInlineMark(
  spans: ResearchInlineSpan[],
  mark: Partial<Omit<ResearchInlineSpan, "text">>,
): ResearchInlineSpan[] {
  return spans.map((span) => ({ ...span, ...mark }));
}

/** Parse inline Markdown into safe, presentation-neutral text runs. */
export function parseResearchInline(source: string): ResearchInlineSpan[] {
  const value = cleanInlineSource(source);
  const tokenPattern =
    /(`[^`\n]+`|\*\*[^*\n]+\*\*|__[^_\n]+__|~~[^~\n]+~~|\[[^\]\n]+\]\([^\n)]+\)|\*[^*\n]+\*|_[^_\n]+_)/g;
  const spans: ResearchInlineSpan[] = [];
  let cursor = 0;

  for (const match of value.matchAll(tokenPattern)) {
    const index = match.index ?? 0;
    if (index > cursor) {
      appendInlineSpan(spans, { text: value.slice(cursor, index) });
    }

    const token = match[0];
    let parsed: ResearchInlineSpan[];
    if (token.startsWith("`")) {
      parsed = [{ text: token.slice(1, -1), code: true }];
    } else if (token.startsWith("**") || token.startsWith("__")) {
      parsed = withInlineMark(parseResearchInline(token.slice(2, -2)), {
        bold: true,
      });
    } else if (token.startsWith("~~")) {
      parsed = withInlineMark(parseResearchInline(token.slice(2, -2)), {
        strike: true,
      });
    } else if (token.startsWith("[")) {
      const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      parsed = link
        ? withInlineMark(parseResearchInline(link[1]), {
            href: safeHref(link[2]),
          })
        : [{ text: token }];
    } else {
      parsed = withInlineMark(parseResearchInline(token.slice(1, -1)), {
        italic: true,
      });
    }

    for (const span of parsed) appendInlineSpan(spans, span);
    cursor = index + token.length;
  }

  if (cursor < value.length) {
    appendInlineSpan(spans, { text: value.slice(cursor) });
  }
  return spans.length > 0 ? spans : [{ text: value }];
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  return trimmed
    .split(/(?<!\\)\|/)
    .map((cell) => cell.trim().replace(/\\\|/g, "|"));
}

function tableDelimiterAlignment(
  cell: string,
): ResearchTableAlignment | undefined {
  const compact = cell.replace(/\s/g, "");
  if (!/^:?-{3,}:?$/.test(compact)) return undefined;
  if (compact.startsWith(":") && compact.endsWith(":")) return "center";
  if (compact.endsWith(":")) return "right";
  return "left";
}

function isHorizontalRule(line: string): boolean {
  return /^\s{0,3}(?:(?:-\s*){3,}|(?:_\s*){3,}|(?:\*\s*){3,})$/.test(
    line,
  );
}

function isBlockStart(lines: string[], index: number): boolean {
  const line = lines[index] ?? "";
  if (!line.trim()) return true;
  if (/^\s{0,3}#{1,6}\s+/.test(line)) return true;
  if (/^\s*```/.test(line)) return true;
  if (/^\s*>/.test(line)) return true;
  if (/^\s*[-+*]\s+/.test(line)) return true;
  if (/^\s*\d+[.)]\s+/.test(line)) return true;
  if (isHorizontalRule(line)) return true;
  if (line.includes("|") && (lines[index + 1] ?? "").includes("|")) {
    const delimiters = splitTableRow(lines[index + 1]);
    if (
      delimiters.length > 0 &&
      delimiters.every((cell) => tableDelimiterAlignment(cell) !== undefined)
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Parse the subset of Markdown used by research reports into a small, reusable
 * document AST. Formatting tokens never leak into plain-text renderers.
 */
export function parseResearchMarkdown(markdown: string): ResearchMarkdownBlock[] {
  const lines = markdown.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").split("\n");
  const blocks: ResearchMarkdownBlock[] = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];
    if (!line.trim()) {
      index += 1;
      continue;
    }

    const fence = /^\s*```\s*([^\s`]*)\s*$/.exec(line);
    if (fence) {
      const code: string[] = [];
      index += 1;
      while (index < lines.length && !/^\s*```\s*$/.test(lines[index])) {
        code.push(lines[index]);
        index += 1;
      }
      if (index < lines.length) index += 1;
      blocks.push({
        type: "code",
        language: fence[1] || undefined,
        text: code.join("\n"),
      });
      continue;
    }

    const heading = /^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line);
    if (heading) {
      blocks.push({
        type: "heading",
        level: heading[1].length,
        content: parseResearchInline(heading[2]),
      });
      index += 1;
      continue;
    }

    if (isHorizontalRule(line)) {
      blocks.push({ type: "rule" });
      index += 1;
      continue;
    }

    if (line.includes("|") && index + 1 < lines.length) {
      const headerCells = splitTableRow(line);
      const delimiterCells = splitTableRow(lines[index + 1]);
      const alignments = delimiterCells.map(tableDelimiterAlignment);
      if (
        headerCells.length > 0 &&
        headerCells.length === delimiterCells.length &&
        alignments.every(
          (alignment): alignment is ResearchTableAlignment =>
            alignment !== undefined,
        )
      ) {
        index += 2;
        const rows: ResearchInlineSpan[][][] = [];
        while (index < lines.length && lines[index].includes("|")) {
          const cells = splitTableRow(lines[index]);
          while (cells.length < headerCells.length) cells.push("");
          rows.push(
            cells.slice(0, headerCells.length).map(parseResearchInline),
          );
          index += 1;
        }
        blocks.push({
          type: "table",
          headers: headerCells.map(parseResearchInline),
          rows,
          alignments,
        });
        continue;
      }
    }

    const unordered = /^\s*([-+*])\s+(.+)$/.exec(line);
    const ordered = /^\s*(\d+)[.)]\s+(.+)$/.exec(line);
    if (unordered || ordered) {
      const isOrdered = Boolean(ordered);
      const items: ResearchListItem[] = [];
      const start = ordered ? Number.parseInt(ordered[1], 10) : 1;
      while (index < lines.length) {
        const candidate = lines[index];
        const itemMatch = isOrdered
          ? /^\s*(\d+)[.)]\s+(.+)$/.exec(candidate)
          : /^\s*[-+*]\s+(.+)$/.exec(candidate);
        if (!itemMatch) break;
        const leadingSpaces = candidate.length - candidate.trimStart().length;
        items.push({
          level: Math.min(4, Math.floor(leadingSpaces / 2)),
          content: parseResearchInline(itemMatch[isOrdered ? 2 : 1]),
        });
        index += 1;
      }
      blocks.push({ type: "list", ordered: isOrdered, start, items });
      continue;
    }

    if (/^\s*>/.test(line)) {
      const quoteLines: string[] = [];
      while (index < lines.length && /^\s*>/.test(lines[index])) {
        quoteLines.push(lines[index].replace(/^\s*>\s?/, ""));
        index += 1;
      }
      blocks.push({
        type: "quote",
        content: parseResearchInline(quoteLines.join(" ")),
      });
      continue;
    }

    const paragraphLines = [line.trim()];
    index += 1;
    while (index < lines.length && !isBlockStart(lines, index)) {
      paragraphLines.push(lines[index].trim());
      index += 1;
    }
    blocks.push({
      type: "paragraph",
      content: parseResearchInline(paragraphLines.join(" ")),
    });
  }

  return blocks;
}

function inlinePlainText(spans: ResearchInlineSpan[]): string {
  return spans.map((span) => span.text).join("");
}

function cleanDocumentTitle(title: string): string {
  return inlinePlainText(parseResearchInline(title)).replace(/\s+/g, " ").trim() || "Research brief";
}

function comparableText(value: string): string {
  return value
    .normalize("NFKC")
    .toLocaleLowerCase("en")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

function withoutRepeatedTitle(
  blocks: ResearchMarkdownBlock[],
  title: string,
): ResearchMarkdownBlock[] {
  const first = blocks[0];
  if (
    first?.type === "heading" &&
    comparableText(inlinePlainText(first.content)) === comparableText(title)
  ) {
    return blocks.slice(1);
  }
  return blocks;
}

function slugifyResearchTitle(value: string): string {
  const transliterated = cleanDocumentTitle(value)
    .replace(/[ıİ]/g, "i")
    .replace(/[şŞ]/g, "s")
    .replace(/[ğĞ]/g, "g")
    .replace(/[üÜ]/g, "u")
    .replace(/[öÖ]/g, "o")
    .replace(/[çÇ]/g, "c")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 84)
    .replace(/-+$/g, "");
  const safe = transliterated || "aristo-research";
  return WINDOWS_RESERVED_NAMES.test(safe) ? `aristo-${safe}` : safe;
}

/** Create a cross-platform, deliberately bounded artifact filename. */
export function createResearchFilename(
  title: string,
  format: ResearchArtifactInput["format"],
): string {
  const normalized = normalizeFormat(format);
  return `${slugifyResearchTitle(title)}.${EXTENSIONS[normalized]}`;
}

function normalizeDate(value: ResearchArtifactInput["createdAt"]): Date {
  const date = value instanceof Date ? value : new Date(value ?? Date.now());
  return Number.isNaN(date.valueOf()) ? new Date() : date;
}

function formatArtifactDate(value: ResearchArtifactInput["createdAt"]): string {
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "long",
    timeStyle: "short",
  }).format(normalizeDate(value));
}

function formatElapsed(seconds: number | undefined): string | undefined {
  if (seconds === undefined || !Number.isFinite(seconds) || seconds < 0) {
    return undefined;
  }
  const total = Math.round(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const remainingSeconds = total % 60;
  if (hours > 0) return `${hours}h ${minutes}m ${remainingSeconds}s`;
  if (minutes > 0) return `${minutes}m ${remainingSeconds}s`;
  return `${remainingSeconds}s`;
}

function metadataRows(input: ResearchArtifactInput): Array<[string, string]> {
  return [
    ["Prepared by", "Aristo"],
    ["Created", formatArtifactDate(input.createdAt)],
    ...(input.model ? ([["Model", input.model]] as Array<[string, string]>) : []),
    ...(input.duration
      ? ([["Research mode", input.duration]] as Array<[string, string]>)
      : []),
    ...(formatElapsed(input.elapsedSeconds)
      ? ([
          ["Worked for", formatElapsed(input.elapsedSeconds) as string],
        ] as Array<[string, string]>)
      : []),
  ];
}

function inlineMarkdown(spans: ResearchInlineSpan[]): string {
  return spans
    .map((span) => {
      let text = span.text.replace(/\\/g, "\\\\").replace(/\|/g, "\\|");
      if (span.code) text = `\`${text.replace(/`/g, "\\`")}\``;
      if (span.bold) text = `**${text}**`;
      if (span.italic) text = `*${text}*`;
      if (span.strike) text = `~~${text}~~`;
      if (span.href) text = `[${text}](${span.href})`;
      return text;
    })
    .join("");
}

function blocksToMarkdown(blocks: ResearchMarkdownBlock[]): string {
  return blocks
    .map((block) => {
      switch (block.type) {
        case "heading":
          return `${"#".repeat(block.level)} ${inlineMarkdown(block.content)}`;
        case "paragraph":
          return inlineMarkdown(block.content);
        case "list":
          return block.items
            .map((item, itemIndex) => {
              const marker = block.ordered
                ? `${block.start + itemIndex}.`
                : "-";
              return `${"  ".repeat(item.level)}${marker} ${inlineMarkdown(item.content)}`;
            })
            .join("\n");
        case "table": {
          const headers = `| ${block.headers.map(inlineMarkdown).join(" | ")} |`;
          const divider = `| ${block.alignments
            .map((alignment) => {
              if (alignment === "center") return ":---:";
              if (alignment === "right") return "---:";
              return "---";
            })
            .join(" | ")} |`;
          const rows = block.rows
            .map((row) => `| ${row.map(inlineMarkdown).join(" | ")} |`)
            .join("\n");
          return [headers, divider, rows].filter(Boolean).join("\n");
        }
        case "quote":
          return inlineMarkdown(block.content)
            .split("\n")
            .map((line) => `> ${line}`)
            .join("\n");
        case "rule":
          return "---";
        case "code":
          return `\`\`\`${block.language ?? ""}\n${block.text}\n\`\`\``;
      }
    })
    .join("\n\n");
}

function tableToPlainText(block: ResearchTableBlock): string {
  const rows = [
    block.headers.map(inlinePlainText),
    ...block.rows.map((row) => row.map(inlinePlainText)),
  ];
  return rows
    .map((row, rowIndex) => {
      const rendered = row
        .map((cell) => (cell ?? "").replace(/\s*\n\s*/g, " "))
        .join(" | ");
      if (rowIndex === 0) {
        return `${rendered}\n${row.map(() => "---").join("-+-")}`;
      }
      return rendered;
    })
    .join("\n");
}

function blocksToPlainText(blocks: ResearchMarkdownBlock[]): string {
  return blocks
    .map((block) => {
      switch (block.type) {
        case "heading":
          return `${inlinePlainText(block.content)}\n${"-".repeat(
            Math.min(72, Math.max(3, inlinePlainText(block.content).length)),
          )}`;
        case "paragraph":
          return inlinePlainText(block.content);
        case "list":
          return block.items
            .map((item, itemIndex) => {
              const marker = block.ordered
                ? `${block.start + itemIndex}.`
                : "•";
              return `${"  ".repeat(item.level)}${marker} ${inlinePlainText(item.content)}`;
            })
            .join("\n");
        case "table":
          return tableToPlainText(block);
        case "quote":
          return `“${inlinePlainText(block.content)}”`;
        case "rule":
          return "—".repeat(32);
        case "code":
          return block.text;
      }
    })
    .join("\n\n");
}

/** Return report content with all Markdown control tokens removed. */
export function toPlainResearchText(markdown: string): string {
  return blocksToPlainText(parseResearchMarkdown(markdown));
}

function createMarkdownArtifact(input: ResearchArtifactInput): Blob {
  const title = cleanDocumentTitle(input.title);
  const blocks = withoutRepeatedTitle(parseResearchMarkdown(input.content), title);
  const metadata = metadataRows(input)
    .map(([label, value]) => `**${label}:** ${value}`)
    .join("  \n");
  const query = input.query?.trim()
    ? `\n\n## Research question\n\n${inlineMarkdown(parseResearchInline(input.query.trim()))}`
    : "";
  const document = `# ${title}\n\n> Aristo research brief\n>\n> ${metadata.replace(/\n/g, "\n> ")}${query}\n\n---\n\n${blocksToMarkdown(blocks)}\n`;
  return new Blob([document], { type: MIME_TYPES.MD });
}

function createTextArtifact(input: ResearchArtifactInput): Blob {
  const title = cleanDocumentTitle(input.title);
  const blocks = withoutRepeatedTitle(parseResearchMarkdown(input.content), title);
  const metadata = metadataRows(input)
    .map(([label, value]) => `${label}: ${value}`)
    .join("\n");
  const query = input.query?.trim()
    ? `\n\nRESEARCH QUESTION\n${input.query.trim()}`
    : "";
  const document = `${title}\n${"=".repeat(Math.min(84, Math.max(8, title.length)))}\n\nARISTO RESEARCH BRIEF\n${metadata}${query}\n\n${"—".repeat(36)}\n\n${blocksToPlainText(blocks)}\n`;
  return new Blob([document], { type: MIME_TYPES.TXT });
}

function estimateCoverFontSize(
  title: string,
  maximum = 38,
  minimum = 11,
  maximumHeight = 350,
): number {
  for (let size = maximum; size >= minimum; size -= 1) {
    const averageCharactersPerLine = Math.max(16, Math.floor(445 / (size * 0.53)));
    const explicitLines = title.split(/\n/);
    const estimatedLines = explicitLines.reduce(
      (sum, line) => sum + Math.max(1, Math.ceil(line.length / averageCharactersPerLine)),
      0,
    );
    if (estimatedLines * size * 1.18 <= maximumHeight) return size;
  }
  return minimum;
}

function pdfInline(spans: ResearchInlineSpan[]): Content[] {
  return spans.map(
    (span) =>
      ({
        text: span.text,
        ...(span.bold ? { bold: true } : {}),
        ...(span.italic ? { italics: true } : {}),
        ...(span.code
          ? { background: "#F1EEE8", color: "#3C352E", fontSize: 9.25 }
          : {}),
        ...(span.strike ? { decoration: "lineThrough" } : {}),
        ...(span.href
          ? {
              link: span.href,
              color: "#875728",
              decoration: "underline",
            }
          : {}),
      }) as Content,
  );
}

function pdfTableLayout() {
  return {
    hLineWidth: (rowIndex: number) => (rowIndex <= 1 ? 0.8 : 0.35),
    vLineWidth: () => 0.35,
    hLineColor: (rowIndex: number) =>
      rowIndex <= 1 ? "#A98661" : "#D9D2C8",
    vLineColor: () => "#D9D2C8",
    paddingLeft: () => 7,
    paddingRight: () => 7,
    paddingTop: () => 6,
    paddingBottom: () => 6,
  };
}

function blocksToPdfContent(blocks: ResearchMarkdownBlock[]): Content[] {
  const content: Content[] = [];
  for (const block of blocks) {
    switch (block.type) {
      case "heading": {
        const style =
          block.level <= 1
            ? "reportHeading"
            : block.level === 2
              ? "sectionHeading"
              : "subheading";
        content.push({
          text: pdfInline(block.content),
          style,
          headlineLevel: Math.min(3, block.level),
        } as Content);
        break;
      }
      case "paragraph":
        content.push({
          text: pdfInline(block.content),
          style: "body",
        } as Content);
        break;
      case "list": {
        const items = block.items.map((item) => ({
          text: pdfInline(item.content),
          margin: [Math.min(18, item.level * 9), 0, 0, 0],
        }));
        content.push(
          (block.ordered
            ? {
                ol: items,
                start: block.start,
                style: "bodyList",
              }
            : { ul: items, style: "bodyList" }) as Content,
        );
        break;
      }
      case "table": {
        const columnCount = Math.max(1, block.headers.length);
        const body = [
          block.headers.map((cell, columnIndex) => ({
            text: pdfInline(cell),
            bold: true,
            fillColor: "#EEE8DE",
            color: "#2A241E",
            alignment: block.alignments[columnIndex] ?? "left",
          })),
          ...block.rows.map((row) =>
            row.map((cell, columnIndex) => ({
              text: pdfInline(cell),
              alignment: block.alignments[columnIndex] ?? "left",
            })),
          ),
        ];
        content.push({
          table: {
            headerRows: 1,
            dontBreakRows: true,
            widths: Array.from({ length: columnCount }, () => "*"),
            body,
          },
          layout: pdfTableLayout(),
          margin: [0, 8, 0, 14],
          fontSize: columnCount > 5 ? 7.5 : 8.5,
        } as Content);
        break;
      }
      case "quote":
        content.push({
          table: {
            widths: [3, "*"],
            body: [
              [
                { text: "", fillColor: "#9A6B36" },
                {
                  text: pdfInline(block.content),
                  italics: true,
                  color: "#4B433B",
                  margin: [9, 7, 9, 7],
                  fillColor: "#F6F2EB",
                },
              ],
            ],
          },
          layout: "noBorders",
          margin: [0, 5, 0, 12],
        } as Content);
        break;
      case "rule":
        content.push({
          canvas: [
            {
              type: "line",
              x1: 0,
              y1: 0,
              x2: 487,
              y2: 0,
              lineWidth: 0.6,
              lineColor: "#B9AA99",
            },
          ],
          margin: [0, 10, 0, 14],
        } as Content);
        break;
      case "code":
        content.push({
          text: block.text,
          style: "code",
          background: "#F1EEE8",
        } as Content);
        break;
    }
  }
  return content;
}

function arrayBufferToBase64(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}

async function createPdfArtifact(input: ResearchArtifactInput): Promise<Blob> {
  const title = cleanDocumentTitle(input.title);
  const blocks = withoutRepeatedTitle(parseResearchMarkdown(input.content), title);
  const pdfMake = (await import("pdfmake/build/pdfmake.js")).default;
  const virtualFonts = (await import("pdfmake/build/vfs_fonts.js")).default;
  pdfMake.addVirtualFileSystem(virtualFonts);
  let documentFont = "Roboto";
  if (typeof window !== "undefined") {
    try {
      const fontFiles = {
        "SourceSerif4-Regular.ttf": "/fonts/SourceSerif4-Regular.ttf",
        "SourceSerif4-Bold.ttf": "/fonts/SourceSerif4-Bold.ttf",
        "SourceSerif4-It.ttf": "/fonts/SourceSerif4-It.ttf",
        "SourceSerif4-BoldIt.ttf": "/fonts/SourceSerif4-BoldIt.ttf",
      };
      const fontEntries = await Promise.all(
        Object.entries(fontFiles).map(async ([fileName, url]) => {
          const response = await fetch(url);
          if (!response.ok) throw new Error(`Font request failed: ${response.status}`);
          return [fileName, arrayBufferToBase64(await response.arrayBuffer())] as const;
        }),
      );
      pdfMake.addVirtualFileSystem(Object.fromEntries(fontEntries));
      pdfMake.addFonts({
        SourceSerif4: {
          normal: "SourceSerif4-Regular.ttf",
          bold: "SourceSerif4-Bold.ttf",
          italics: "SourceSerif4-It.ttf",
          bolditalics: "SourceSerif4-BoldIt.ttf",
        },
      });
      documentFont = "SourceSerif4";
    } catch {
      // Built-in Roboto keeps export available if a local font asset is missing.
    }
  }

  const metadata = metadataRows(input);
  // Keep the entire cover stack on page one even when a user supplies a very
  // long research title. The remaining height is reserved for the question,
  // rule and metadata rather than allowing pdfmake to flow those onto page two.
  const coverFontSize = estimateCoverFontSize(title, 38, 11, 235);
  const definition: TDocumentDefinitions = {
    pageSize: "A4",
    pageMargins: [54, 66, 54, 58],
    info: {
      title,
      author: "Aristo",
      subject: input.query?.trim() || "Local research brief",
      keywords: "Aristo, local research, research brief",
      creationDate: normalizeDate(input.createdAt),
    },
    background: (currentPage, pageSize) => {
      if (currentPage !== 1) return { text: "" };
      return {
        canvas: [
          {
            type: "rect",
            x: 0,
            y: 0,
            w: pageSize.width,
            h: pageSize.height,
            color: "#FBFAF7",
          },
          {
            type: "rect",
            x: 0,
            y: 0,
            w: 15,
            h: pageSize.height,
            color: "#8D5C2C",
          },
          {
            type: "line",
            x1: 54,
            y1: 116,
            x2: 54,
            y2: pageSize.height - 86,
            lineWidth: 0.8,
            lineColor: "#C6A57D",
          },
        ],
      } as Content;
    },
    header: (currentPage) => {
      if (currentPage === 1) return { text: "" };
      return {
        columns: [
          {
            text: "ARISTO / RESEARCH BRIEF",
            color: "#76502A",
            fontSize: 7.5,
            characterSpacing: 1.1,
          },
          {
            text: formatArtifactDate(input.createdAt),
            alignment: "right",
            color: "#777068",
            fontSize: 7.5,
          },
        ],
        margin: [54, 27, 54, 0],
      };
    },
    footer: (currentPage, pageCount) => {
      if (currentPage === 1) return { text: "" };
      return {
        columns: [
          {
            text: "Generated locally with Aristo",
            color: "#777068",
            fontSize: 7.5,
          },
          {
            text: `${currentPage - 1} / ${Math.max(1, pageCount - 1)}`,
            alignment: "right",
            color: "#777068",
            fontSize: 7.5,
          },
        ],
        margin: [54, 0, 54, 24],
      };
    },
    defaultStyle: {
      font: documentFont,
      fontSize: 10.25,
      lineHeight: 1.36,
      color: "#28231F",
    },
    content: [
      {
        stack: [
          {
            text: "ARISTO",
            fontSize: 10,
            bold: true,
            color: "#8D5C2C",
            characterSpacing: 2.4,
            margin: [18, 27, 0, 104],
          },
          {
            text: title,
            fontSize: coverFontSize,
            bold: true,
            lineHeight: 1.05,
            color: "#181512",
            margin: [18, 0, 0, 26],
          },
          {
            canvas: [
              {
                type: "line",
                x1: 18,
                y1: 0,
                x2: 162,
                y2: 0,
                lineWidth: 1.2,
                lineColor: "#8D5C2C",
              },
            ],
            margin: [0, 0, 0, 25],
          },
          ...(input.query?.trim()
            ? [
                {
                  text: input.query.trim(),
                  fontSize: 11,
                  color: "#514940",
                  italics: true,
                  lineHeight: 1.35,
                  margin: [18, 0, 44, 28],
                } as Content,
              ]
            : []),
          {
            table: {
              widths: [82, "*"],
              body: metadata.map(([label, value]) => [
                {
                  text: label.toUpperCase(),
                  fontSize: 7,
                  bold: true,
                  color: "#8D5C2C",
                  characterSpacing: 0.8,
                  margin: [0, 2, 0, 2],
                },
                {
                  text: value,
                  fontSize: 8.5,
                  color: "#4B443D",
                  margin: [0, 2, 0, 2],
                },
              ]),
            },
            layout: "noBorders",
            margin: [18, 0, 24, 0],
          },
        ],
        pageBreak: "after",
      } as Content,
      {
        text: "Research brief",
        style: "bodyTitle",
        headlineLevel: 1,
      } as Content,
      ...(input.query?.trim()
        ? [
            {
              text: "Research question",
              style: "questionLabel",
              headlineLevel: 2,
            } as Content,
            {
              text: input.query.trim(),
              style: "question",
            } as Content,
          ]
        : []),
      ...blocksToPdfContent(blocks),
    ],
    styles: {
      bodyTitle: {
        fontSize: 25,
        bold: true,
        color: "#191511",
        margin: [0, 0, 0, 20],
      },
      questionLabel: {
        fontSize: 8,
        bold: true,
        color: "#8D5C2C",
        characterSpacing: 1.1,
        margin: [0, 0, 0, 5],
      },
      question: {
        fontSize: 12,
        italics: true,
        color: "#4D453D",
        margin: [0, 0, 0, 20],
      },
      reportHeading: {
        fontSize: 18,
        bold: true,
        color: "#1C1814",
        margin: [0, 16, 0, 8],
      },
      sectionHeading: {
        fontSize: 14.5,
        bold: true,
        color: "#1C1814",
        margin: [0, 18, 0, 7],
      },
      subheading: {
        fontSize: 11.5,
        bold: true,
        color: "#332B24",
        margin: [0, 12, 0, 5],
      },
      body: { margin: [0, 0, 0, 9] },
      bodyList: { margin: [10, 0, 0, 10] },
      code: {
        fontSize: 8.5,
        color: "#342E28",
        margin: [8, 6, 8, 12],
      },
    },
    pageBreakBefore: (currentNode, nodeQueries) => {
      if (!currentNode.headlineLevel || currentNode.headlineLevel > 3) return false;
      const followingNodes = nodeQueries.getFollowingNodesOnPage();
      const verticalRatio = currentNode.startPosition?.verticalRatio ?? 0;
      return followingNodes.length === 0 || verticalRatio > 0.82;
    },
  };

  return pdfMake.createPdf(definition).getBlob();
}

async function createDocxArtifact(input: ResearchArtifactInput): Promise<Blob> {
  const {
    AlignmentType,
    BorderStyle,
    Document,
    ExternalHyperlink,
    Footer,
    Header,
    HeadingLevel,
    LevelFormat,
    NumberFormat,
    PageNumber,
    Packer,
    Paragraph,
    SectionType,
    ShadingType,
    Table,
    TableCell,
    TableLayoutType,
    TableRow,
    TextRun,
    VerticalAlign,
    WidthType,
  } = await import("docx");

  const title = cleanDocumentTitle(input.title);
  const blocks = withoutRepeatedTitle(parseResearchMarkdown(input.content), title);
  const coverFontSize = Math.max(18, estimateCoverFontSize(title, 44, 18));
  const neutralBorder = {
    style: BorderStyle.SINGLE,
    color: "D9D2C8",
    size: 3,
  };

  const createRuns = (spans: ResearchInlineSpan[], forceBold = false) =>
    spans.map((span) => {
      const run = new TextRun({
        text: span.text,
        bold: forceBold || span.bold,
        italics: span.italic,
        strike: span.strike,
        font: span.code ? "Courier New" : "Times New Roman",
        color: span.code ? "4C433A" : span.href ? "875728" : "28231F",
        ...(span.code ? { shading: { fill: "F1EEE8" } } : {}),
      });
      return span.href
        ? new ExternalHyperlink({
            link: span.href,
            children: [run],
          })
        : run;
    });

  const paragraphFromInline = (
    spans: ResearchInlineSpan[],
    options: Exclude<ConstructorParameters<typeof Paragraph>[0], string> = {},
  ) =>
    new Paragraph({
      ...options,
      children: createRuns(spans),
    });

  const bodyChildren: Array<InstanceType<typeof Paragraph> | InstanceType<typeof Table>> = [];
  if (input.query?.trim()) {
    bodyChildren.push(
      new Paragraph({
        text: "RESEARCH QUESTION",
        style: "QuestionLabel",
        keepNext: true,
      }),
      new Paragraph({
        children: [
          new TextRun({
            text: input.query.trim(),
            italics: true,
            color: "514940",
            size: 24,
          }),
        ],
        spacing: { after: 360 },
        keepLines: true,
        widowControl: true,
      }),
    );
  }

  let listInstance = 1;
  for (const block of blocks) {
    switch (block.type) {
      case "heading":
        bodyChildren.push(
          paragraphFromInline(block.content, {
            heading:
              block.level <= 1
                ? HeadingLevel.HEADING_1
                : block.level === 2
                  ? HeadingLevel.HEADING_2
                  : HeadingLevel.HEADING_3,
            keepNext: true,
            widowControl: true,
          }),
        );
        break;
      case "paragraph":
        bodyChildren.push(
          paragraphFromInline(block.content, {
            spacing: { after: 180, line: 330 },
            keepLines: true,
            widowControl: true,
          }),
        );
        break;
      case "list": {
        const instance = listInstance;
        listInstance += 1;
        block.items.forEach((item) => {
          bodyChildren.push(
            paragraphFromInline(item.content, {
              numbering: {
                reference: block.ordered ? "aristo-numbered" : "aristo-bullets",
                level: Math.min(4, item.level),
                instance,
              },
              spacing: { after: 90, line: 310 },
              keepLines: true,
              widowControl: true,
            }),
          );
        });
        break;
      }
      case "table": {
        const columnCount = Math.max(1, block.headers.length);
        const tableWidth = 9746;
        const contentLengths = block.headers.map((header, columnIndex) =>
          Math.max(
            inlinePlainText(header).length,
            ...block.rows.map((row) => inlinePlainText(row[columnIndex] ?? []).length),
          ),
        );
        const columnWeights = contentLengths.map((length) =>
          Math.max(8, Math.min(34, Math.sqrt(Math.max(1, length)) * 4)),
        );
        const minimumWidth = Math.min(780, Math.floor((tableWidth / columnCount) * 0.62));
        const distributable = Math.max(0, tableWidth - minimumWidth * columnCount);
        const totalWeight = columnWeights.reduce((total, weight) => total + weight, 0);
        const columnWidths = columnWeights.map((weight) =>
          Math.floor(minimumWidth + (distributable * weight) / totalWeight),
        );
        columnWidths[columnWidths.length - 1] +=
          tableWidth - columnWidths.reduce((total, width) => total + width, 0);
        const createCell = (
          spans: ResearchInlineSpan[],
          isHeader: boolean,
          columnIndex: number,
        ) =>
          new TableCell({
            width: { size: columnWidths[columnIndex], type: WidthType.DXA },
            shading: isHeader
              ? { fill: "EEE8DE", type: ShadingType.CLEAR }
              : undefined,
            margins: { top: 90, right: 100, bottom: 90, left: 100 },
            verticalAlign: VerticalAlign.CENTER,
            children: [
              new Paragraph({
                children: createRuns(spans, isHeader),
                spacing: { after: 0, line: 260 },
              }),
            ],
          });
        const rows = [
          new TableRow({
            tableHeader: true,
            cantSplit: true,
            children: block.headers.map((cell, columnIndex) =>
              createCell(cell, true, columnIndex),
            ),
          }),
          ...block.rows.map(
            (row) =>
              new TableRow({
                cantSplit: true,
                children: row.map((cell, columnIndex) =>
                  createCell(cell, false, columnIndex),
                ),
              }),
          ),
        ];
        bodyChildren.push(
          new Table({
            rows,
            width: { size: tableWidth, type: WidthType.DXA },
            columnWidths,
            layout: TableLayoutType.FIXED,
            borders: {
              top: neutralBorder,
              bottom: neutralBorder,
              left: neutralBorder,
              right: neutralBorder,
              insideHorizontal: neutralBorder,
              insideVertical: neutralBorder,
            },
          }),
          new Paragraph({ spacing: { after: 160 } }),
        );
        break;
      }
      case "quote":
        bodyChildren.push(
          paragraphFromInline(block.content, {
            border: {
              left: {
                style: BorderStyle.SINGLE,
                color: "9A6B36",
                size: 16,
                space: 10,
              },
            },
            shading: { fill: "F6F2EB", type: ShadingType.CLEAR },
            spacing: { before: 80, after: 200, line: 320 },
            indent: { left: 220, right: 180 },
            keepLines: true,
          }),
        );
        break;
      case "rule":
        bodyChildren.push(
          new Paragraph({
            border: {
              bottom: {
                style: BorderStyle.SINGLE,
                color: "B9AA99",
                size: 4,
                space: 8,
              },
            },
            spacing: { before: 100, after: 180 },
          }),
        );
        break;
      case "code":
        bodyChildren.push(
          new Paragraph({
            children: [
              new TextRun({
                text: block.text,
                font: "Courier New",
                size: 18,
                color: "342E28",
              }),
            ],
            shading: { fill: "F1EEE8", type: ShadingType.CLEAR },
            indent: { left: 180, right: 180 },
            spacing: { before: 80, after: 200, line: 280 },
            keepLines: true,
          }),
        );
        break;
    }
  }

  const coverMetadata = metadataRows(input).flatMap(([label, value]) => [
    new Paragraph({
      children: [
        new TextRun({
          text: `${label.toUpperCase()}  `,
          bold: true,
          color: "8D5C2C",
          size: 15,
          characterSpacing: 12,
        }),
        new TextRun({
          text: value,
          color: "4B443D",
          size: 18,
        }),
      ],
      spacing: { after: 80 },
      indent: { left: 380 },
    }),
  ]);

  const document = new Document({
    creator: "Aristo",
    title,
    subject: input.query?.trim() || "Local research brief",
    description: "A research brief prepared locally with Aristo.",
    keywords: "Aristo, local research, research brief",
    styles: {
      default: {
        document: {
          run: {
            font: "Times New Roman",
            size: 22,
            color: "28231F",
          },
          paragraph: {
            spacing: { line: 330, after: 180 },
          },
        },
        heading1: {
          run: {
            font: "Times New Roman",
            size: 36,
            bold: true,
            color: "1C1814",
          },
          paragraph: {
            spacing: { before: 320, after: 140 },
            keepNext: true,
          },
        },
        heading2: {
          run: {
            font: "Times New Roman",
            size: 29,
            bold: true,
            color: "1C1814",
          },
          paragraph: {
            spacing: { before: 300, after: 120 },
            keepNext: true,
          },
        },
        heading3: {
          run: {
            font: "Times New Roman",
            size: 24,
            bold: true,
            color: "332B24",
          },
          paragraph: {
            spacing: { before: 230, after: 90 },
            keepNext: true,
          },
        },
      },
      paragraphStyles: [
        {
          id: "QuestionLabel",
          name: "Question label",
          run: {
            font: "Times New Roman",
            size: 16,
            bold: true,
            color: "8D5C2C",
            characterSpacing: 16,
          },
          paragraph: { spacing: { after: 80 }, keepNext: true },
        },
      ],
    },
    numbering: {
      config: [
        {
          reference: "aristo-numbered",
          levels: Array.from({ length: 5 }, (_, level) => ({
            level,
            format: LevelFormat.DECIMAL,
            text: `%${level + 1}.`,
            alignment: AlignmentType.LEFT,
            style: {
              paragraph: {
                indent: { left: 520 + level * 300, hanging: 260 },
              },
              run: { font: "Times New Roman", color: "8D5C2C" },
            },
          })),
        },
        {
          reference: "aristo-bullets",
          levels: Array.from({ length: 5 }, (_, level) => ({
            level,
            format: LevelFormat.BULLET,
            text: level % 2 === 0 ? "•" : "–",
            alignment: AlignmentType.LEFT,
            style: {
              paragraph: {
                indent: { left: 520 + level * 300, hanging: 260 },
              },
              run: { font: "Times New Roman", color: "8D5C2C" },
            },
          })),
        },
      ],
    },
    sections: [
      {
        properties: {
          type: SectionType.NEXT_PAGE,
          page: {
            size: { width: 11906, height: 16838 },
            margin: {
              top: 900,
              right: 1050,
              bottom: 900,
              left: 1050,
            },
          },
        },
        children: [
          new Paragraph({
            children: [
              new TextRun({
                text: "ARISTO",
                bold: true,
                color: "8D5C2C",
                size: 20,
                characterSpacing: 48,
              }),
            ],
            spacing: { before: 280, after: 1480 },
            indent: { left: 380 },
          }),
          new Paragraph({
            children: [
              new TextRun({
                text: title,
                bold: true,
                color: "181512",
                font: "Times New Roman",
                size: coverFontSize * 2,
              }),
            ],
            border: {
              bottom: {
                style: BorderStyle.SINGLE,
                color: "8D5C2C",
                size: 12,
                space: 18,
              },
            },
            spacing: { after: 420, line: Math.round(coverFontSize * 24) },
            indent: { left: 380, right: 420 },
            keepLines: true,
            widowControl: true,
          }),
          ...(input.query?.trim()
            ? [
                new Paragraph({
                  children: [
                    new TextRun({
                      text: input.query.trim(),
                      italics: true,
                      color: "514940",
                      size: 22,
                    }),
                  ],
                  spacing: { after: 440, line: 330 },
                  indent: { left: 380, right: 600 },
                  keepLines: true,
                }),
              ]
            : []),
          ...coverMetadata,
        ],
      },
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 },
            margin: {
              top: 1080,
              right: 1080,
              bottom: 1020,
              left: 1080,
              header: 420,
              footer: 420,
            },
            pageNumbers: { start: 1, formatType: NumberFormat.DECIMAL },
          },
        },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                children: [
                  new TextRun({
                    text: "ARISTO / RESEARCH BRIEF",
                    bold: true,
                    color: "76502A",
                    size: 14,
                    characterSpacing: 18,
                  }),
                ],
                border: {
                  bottom: {
                    style: BorderStyle.SINGLE,
                    color: "D9D2C8",
                    size: 3,
                    space: 6,
                  },
                },
              }),
            ],
          }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: "Generated locally with Aristo   •   ",
                    color: "777068",
                    size: 14,
                  }),
                  new TextRun({ children: [PageNumber.CURRENT], size: 14 }),
                  new TextRun({ text: " / ", size: 14 }),
                  new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 14 }),
                ],
              }),
            ],
          }),
        },
        children: [
          new Paragraph({
            text: "Research brief",
            heading: HeadingLevel.TITLE,
            spacing: { after: 340 },
          }),
          ...bodyChildren,
        ],
      },
    ],
  });

  return Packer.toBlob(document);
}

interface SpreadsheetFindingRow {
  order: number;
  section: string;
  type: string;
  content: string;
  link: string;
}

function extractSpreadsheetRows(blocks: ResearchMarkdownBlock[]): {
  findings: SpreadsheetFindingRow[];
  tables: Array<{
    table: number;
    section: string;
    row: number;
    column: string;
    value: string;
  }>;
} {
  const findings: SpreadsheetFindingRow[] = [];
  const tables: Array<{
    table: number;
    section: string;
    row: number;
    column: string;
    value: string;
  }> = [];
  let section = "Research brief";
  let order = 1;
  let tableNumber = 0;

  const addFinding = (
    type: string,
    content: string,
    spans?: ResearchInlineSpan[],
  ) => {
    findings.push({
      order,
      section,
      type,
      content,
      link: spans?.find((span) => span.href)?.href ?? "",
    });
    order += 1;
  };

  for (const block of blocks) {
    switch (block.type) {
      case "heading":
        section = inlinePlainText(block.content);
        addFinding(`Heading ${block.level}`, section, block.content);
        break;
      case "paragraph":
        addFinding("Narrative", inlinePlainText(block.content), block.content);
        break;
      case "list":
        block.items.forEach((item, itemIndex) => {
          addFinding(
            block.ordered ? `Step ${block.start + itemIndex}` : "Finding",
            inlinePlainText(item.content),
            item.content,
          );
        });
        break;
      case "quote":
        addFinding("Quotation", inlinePlainText(block.content), block.content);
        break;
      case "code":
        addFinding(block.language ? `Code (${block.language})` : "Code", block.text);
        break;
      case "table": {
        tableNumber += 1;
        addFinding("Data table", `Table ${tableNumber}: ${block.rows.length} data rows`);
        block.rows.forEach((row, rowIndex) => {
          row.forEach((cell, columnIndex) => {
            tables.push({
              table: tableNumber,
              section,
              row: rowIndex + 1,
              column:
                inlinePlainText(block.headers[columnIndex] ?? []) ||
                `Column ${columnIndex + 1}`,
              value: inlinePlainText(cell),
            });
          });
        });
        break;
      }
      case "rule":
        break;
    }
  }

  return { findings, tables };
}

async function createXlsxArtifact(input: ResearchArtifactInput): Promise<Blob> {
  const ExcelJS = (await import("exceljs")).default;
  const title = cleanDocumentTitle(input.title);
  const blocks = withoutRepeatedTitle(parseResearchMarkdown(input.content), title);
  const { findings, tables } = extractSpreadsheetRows(blocks);
  const summaryRows: Array<Array<string | number>> = [
    [title],
    ["ARISTO RESEARCH BRIEF"],
    [],
    ["Field", "Value"],
    ...metadataRows(input),
    ...(input.query?.trim() ? [["Research question", input.query.trim()]] : []),
    [],
    ["Content profile", "Value"],
    ["Sections", blocks.filter((block) => block.type === "heading").length],
    ["Findings / narrative rows", findings.length],
    ["Structured tables", blocks.filter((block) => block.type === "table").length],
    ["Structured data cells", tables.length],
  ];

  const findingRows: Array<Array<string | number>> = [
    ["Order", "Section", "Type", "Content", "Source / link"],
    ...findings.map((finding) => [
      finding.order,
      finding.section,
      finding.type,
      finding.content,
      finding.link,
    ]),
  ];

  const dataRows: Array<Array<string | number>> = [
    ["Table", "Section", "Row", "Column", "Value"],
    ...tables.map((cell) => [
      cell.table,
      cell.section,
      cell.row,
      cell.column,
      spreadsheetValue(cell.value),
    ]),
  ];

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Aristo";
  workbook.lastModifiedBy = "Aristo";
  workbook.created = normalizeDate(input.createdAt);
  workbook.modified = new Date();
  workbook.title = title;
  workbook.subject = input.query?.trim() || "Local research brief";
  workbook.keywords = "Aristo, local research, Ollama";

  const commonSheetOptions = {
    properties: { defaultRowHeight: 24 },
    pageSetup: {
      paperSize: 9,
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: {
        left: 0.35,
        right: 0.35,
        top: 0.55,
        bottom: 0.55,
        header: 0.2,
        footer: 0.2,
      },
    },
  } as const;
  const summarySheet = workbook.addWorksheet("Summary", {
    ...commonSheetOptions,
    views: [{ state: "frozen", ySplit: 4, topLeftCell: "A5", activeCell: "A5" }],
  });
  const findingsSheet = workbook.addWorksheet("Findings", {
    ...commonSheetOptions,
    views: [{ state: "frozen", ySplit: 1, topLeftCell: "A2", activeCell: "A2" }],
    pageSetup: { ...commonSheetOptions.pageSetup, orientation: "landscape" },
  });
  const dataSheet = workbook.addWorksheet("Data", {
    ...commonSheetOptions,
    views: [{ state: "frozen", ySplit: 1, topLeftCell: "A2", activeCell: "A2" }],
    pageSetup: { ...commonSheetOptions.pageSetup, orientation: "landscape" },
  });

  summarySheet.addRows(summaryRows);
  findingsSheet.addRows(findingRows);
  dataSheet.addRows(dataRows);
  summarySheet.mergeCells("A1:B1");
  summarySheet.mergeCells("A2:B2");
  summarySheet.columns = [{ width: 28 }, { width: 92 }];
  findingsSheet.columns = [
    { width: 9 },
    { width: 31 },
    { width: 18 },
    { width: 92 },
    { width: 45 },
  ];
  dataSheet.columns = [
    { width: 9 },
    { width: 31 },
    { width: 9 },
    { width: 28 },
    { width: 72 },
  ];

  summarySheet.getRow(1).height = Math.max(42, Math.ceil(title.length / 88) * 24);
  summarySheet.getRow(2).height = 22;
  summarySheet.getRow(3).height = 9;
  findingsSheet.eachRow((row, rowNumber) => {
    row.height =
      rowNumber === 1
        ? 28
        : Math.min(
            108,
            Math.max(24, Math.ceil(String(row.getCell(4).value ?? "").length / 78) * 18),
          );
  });
  dataSheet.eachRow((row, rowNumber) => {
    row.height =
      rowNumber === 1
        ? 28
        : Math.min(
            90,
            Math.max(24, Math.ceil(String(row.getCell(5).value ?? "").length / 64) * 18),
          );
  });

  const summaryHeaders = new Set(
    summaryRows
      .map((row, index) =>
        [title, "ARISTO RESEARCH BRIEF", "Field", "Content profile"].includes(
          String(row[0] ?? ""),
        )
          ? index + 1
          : 0,
      )
      .filter(Boolean),
  );
  applySpreadsheetPresentation(summarySheet, summaryHeaders, true);
  applySpreadsheetPresentation(findingsSheet, new Set([1]));
  applySpreadsheetPresentation(dataSheet, new Set([1]));
  findingsSheet.autoFilter = `A1:E${Math.max(1, findingsSheet.rowCount)}`;
  dataSheet.autoFilter = `A1:E${Math.max(1, dataSheet.rowCount)}`;
  findingsSheet.headerFooter.oddFooter = "Aristo research  |  Page &P of &N";
  dataSheet.headerFooter.oddFooter = "Aristo data  |  Page &P of &N";
  summarySheet.headerFooter.oddFooter = "Aristo  |  Page &P of &N";

  for (let rowNumber = 2; rowNumber <= findingsSheet.rowCount; rowNumber += 1) {
    applySpreadsheetHyperlink(findingsSheet.getCell(rowNumber, 5));
  }
  for (let rowNumber = 2; rowNumber <= dataSheet.rowCount; rowNumber += 1) {
    applySpreadsheetHyperlink(dataSheet.getCell(rowNumber, 5));
  }

  const bytes = await workbook.xlsx.writeBuffer();
  return new Blob([bytes as unknown as BlobPart], { type: MIME_TYPES.XLSX });
}

function spreadsheetValue(value: string): string | number {
  const normalized = value.trim();
  if (/^-?(?:\d+|\d*\.\d+)$/.test(normalized)) {
    const numeric = Number(normalized);
    if (Number.isFinite(numeric)) return numeric;
  }
  return value;
}

function applySpreadsheetPresentation(
  sheet: Worksheet,
  headerRows: Set<number>,
  summary = false,
) {
  sheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    const isHeader = headerRows.has(rowNumber);
    row.eachCell({ includeEmpty: true }, (cell) => {
      cell.font = {
        name: "Times New Roman",
        size: summary && rowNumber === 1 ? 20 : 11,
        bold: isHeader,
        color: { argb: isHeader ? "FFFDFDF9" : "FF28231F" },
      };
      if (isHeader) {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FF76502A" },
        };
      }
      cell.alignment = { vertical: "top", wrapText: true };
      cell.border = {
        bottom: { style: "thin", color: { argb: "FFD9D2C8" } },
      };
    });
  });
}

function applySpreadsheetHyperlink(cell: {
  value: unknown;
  font?: Record<string, unknown>;
}) {
  const value = typeof cell.value === "string" ? cell.value.trim() : "";
  if (!/^https?:\/\//i.test(value)) return;
  cell.value = { text: value, hyperlink: value };
  cell.font = {
    name: "Times New Roman",
    size: 11,
    color: { argb: "FF76502A" },
    underline: true,
  };
}

interface PresentationTextSegment {
  type: "text";
  title: string;
  lines: string[];
}

interface PresentationTableSegment {
  type: "table";
  title: string;
  headers: string[];
  rows: string[][];
  note?: string;
}

type PresentationSegment = PresentationTextSegment | PresentationTableSegment;

function presentationInlineText(spans: ResearchInlineSpan[]) {
  return spans
    .map((span) => {
      if (!span.href || span.text.includes(span.href)) return span.text;
      return `${span.text} — ${span.href}`;
    })
    .join("");
}

function wrapPresentationText(text: string, maximumCharacters = 100): string[] {
  const output: string[] = [];
  for (const sourceLine of text.replace(/\r/g, "").split("\n")) {
    if (!sourceLine.trim()) {
      output.push("");
      continue;
    }
    const words = sourceLine.trim().split(/\s+/);
    let line = "";
    for (const originalWord of words) {
      const wordParts: string[] = [];
      let word = originalWord;
      while (word.length > maximumCharacters) {
        wordParts.push(word.slice(0, maximumCharacters));
        word = word.slice(maximumCharacters);
      }
      if (word) wordParts.push(word);
      for (const part of wordParts) {
        if (!line) {
          line = part;
        } else if (line.length + part.length + 1 <= maximumCharacters) {
          line += ` ${part}`;
        } else {
          output.push(line);
          line = part;
        }
      }
    }
    if (line) output.push(line);
  }
  return output;
}

function blocksToPresentationSegments(
  blocks: ResearchMarkdownBlock[],
): PresentationSegment[] {
  const segments: PresentationSegment[] = [];
  const maximumLines = 15;
  let sectionTitle = "Research findings";
  let sectionSegment = 0;
  let lines: string[] = [];

  const nextSectionTitle = () => {
    sectionSegment += 1;
    return sectionSegment === 1 ? sectionTitle : `${sectionTitle} / continued`;
  };

  const flushText = () => {
    if (lines.some((line) => line.trim())) {
      segments.push({ type: "text", title: nextSectionTitle(), lines });
    }
    lines = [];
  };

  const addLines = (incoming: string[], blankAfter = true) => {
    for (const line of incoming) {
      if (lines.length >= maximumLines) flushText();
      lines.push(line);
    }
    if (blankAfter && lines.length > 0 && lines.length < maximumLines) lines.push("");
  };

  for (const block of blocks) {
    switch (block.type) {
      case "heading": {
        const heading = presentationInlineText(block.content);
        if (block.level <= 2) {
          flushText();
          sectionTitle = heading;
          sectionSegment = 0;
        } else {
          addLines(wrapPresentationText(heading.toUpperCase(), 92));
        }
        break;
      }
      case "paragraph":
        addLines(wrapPresentationText(presentationInlineText(block.content)));
        break;
      case "list":
        block.items.forEach((item, itemIndex) => {
          const marker = block.ordered ? `${block.start + itemIndex}.` : "•";
          const wrapped = wrapPresentationText(
            `${marker} ${presentationInlineText(item.content)}`,
            96,
          );
          addLines(
            wrapped.map((line, lineIndex) =>
              lineIndex === 0 ? `${"  ".repeat(item.level)}${line}` : `   ${line}`,
            ),
            false,
          );
        });
        if (lines.length > 0 && lines.length < maximumLines) lines.push("");
        break;
      case "quote":
        {
          const quote = `“${presentationInlineText(block.content)}”`;
          const previous = segments.at(-1);
          const previousBase = previous?.title.replace(/ \/ continued$/, "");
          // A quote immediately after a table should read as its editorial
          // takeaway, not become an almost-empty continuation slide.
          if (
            lines.length === 0 &&
            previous?.type === "table" &&
            previousBase === sectionTitle
          ) {
            previous.note = quote;
          } else {
            addLines(wrapPresentationText(quote, 96));
          }
        }
        break;
      case "code":
        addLines(
          block.text
            .split("\n")
            .flatMap((line) => wrapPresentationText(line, 92)),
        );
        break;
      case "rule":
        if (lines.length > 0 && lines.length < maximumLines) lines.push("");
        break;
      case "table": {
        flushText();
        const headers = block.headers.map(presentationInlineText);
        const rows = block.rows.map((row) => row.map(presentationInlineText));
        if (headers.length > 5) {
          rows.forEach((row, rowIndex) => {
            const rowText = row
              .map(
                (cell, columnIndex) =>
                  `${headers[columnIndex] || `Column ${columnIndex + 1}`}: ${cell}`,
              )
              .join("\n");
            addLines(
              wrapPresentationText(`Row ${rowIndex + 1}\n${rowText}`, 90),
            );
          });
          break;
        }
        let chunk: string[][] = [];
        let characterBudget = 0;
        const flushTable = () => {
          if (chunk.length > 0) {
            segments.push({
              type: "table",
              title: nextSectionTitle(),
              headers,
              rows: chunk,
            });
          }
          chunk = [];
          characterBudget = 0;
        };
        rows.forEach((row, rowIndex) => {
          const rowLength = row.join(" ").length;
          if (rowLength > 520) {
            flushTable();
            const rowText = row
              .map((cell, columnIndex) => `${headers[columnIndex] || `Column ${columnIndex + 1}`}: ${cell}`)
              .join("\n");
            const wrapped = wrapPresentationText(`Row ${rowIndex + 1}\n${rowText}`, 96);
            for (let cursor = 0; cursor < wrapped.length; cursor += maximumLines) {
              segments.push({
                type: "text",
                title: `${sectionTitle} / data`,
                lines: wrapped.slice(cursor, cursor + maximumLines),
              });
            }
            return;
          }
          if (chunk.length >= 4 || characterBudget + rowLength > 560) flushTable();
          chunk.push(row);
          characterBudget += rowLength;
        });
        flushTable();
        break;
      }
    }
  }
  flushText();
  if (segments.length === 0) {
    return [
      {
        type: "text",
        title: "Research findings",
        lines: ["No narrative content was supplied."],
      },
    ];
  }

  for (let index = 1; index < segments.length; index += 1) {
    const current = segments[index];
    const previous = segments[index - 1];
    if (current.type !== "text" || previous.type !== "text") continue;
    const currentBase = current.title.replace(/ \/ continued$/, "");
    const previousBase = previous.title.replace(/ \/ continued$/, "");
    if (currentBase !== previousBase || current.lines.length > 4) continue;
    const combined = [...previous.lines, ...current.lines];
    const splitAt = Math.ceil(combined.length / 2);
    previous.lines = combined.slice(0, splitAt);
    current.lines = combined.slice(splitAt);
  }

  return segments;
}

function presentationColumnWidths(
  headers: string[],
  rows: string[][],
  totalWidth: number,
) {
  const lengths = headers.map((header, columnIndex) =>
    Math.max(header.length, ...rows.map((row) => row[columnIndex]?.length ?? 0)),
  );
  const weights = lengths.map((length) =>
    Math.max(5, Math.min(20, Math.sqrt(Math.max(1, length)) * 2.5)),
  );
  const minimum = Math.min(
    1.1,
    (totalWidth / Math.max(1, headers.length)) * 0.62,
  );
  const distributable = Math.max(0, totalWidth - minimum * headers.length);
  const totalWeight = weights.reduce((total, weight) => total + weight, 0);
  const widths = weights.map(
    (weight) => minimum + (distributable * weight) / totalWeight,
  );
  widths[widths.length - 1] +=
    totalWidth - widths.reduce((total, width) => total + width, 0);
  return widths;
}

function presentationHyperlinkRuns(text: string) {
  const runs: Array<{
    text: string;
    options?: {
      hyperlink?: { url: string };
      color?: string;
      underline?: boolean;
    };
  }> = [];
  const pattern = /https?:\/\/[^\s)]+/g;
  let cursor = 0;
  for (const match of text.matchAll(pattern)) {
    const index = match.index ?? 0;
    if (index > cursor) runs.push({ text: text.slice(cursor, index) });
    runs.push({
      text: match[0],
      options: {
        hyperlink: { url: match[0] },
        color: "76502A",
        underline: true,
      },
    });
    cursor = index + match[0].length;
  }
  if (cursor < text.length) runs.push({ text: text.slice(cursor) });
  return runs.length > 0 ? runs : [{ text }];
}

async function createPptxArtifact(input: ResearchArtifactInput): Promise<Blob> {
  const PptxGenJS = (await import("pptxgenjs")).default;
  const title = cleanDocumentTitle(input.title);
  const blocks = withoutRepeatedTitle(parseResearchMarkdown(input.content), title);
  const segments = blocksToPresentationSegments(blocks);
  const deck = new PptxGenJS();
  deck.layout = "LAYOUT_WIDE";
  deck.author = "Aristo";
  deck.company = "Aristo";
  deck.subject = input.query?.trim() || "Local research brief";
  deck.title = title;
  deck.theme = {
    headFontFace: "Times New Roman",
    bodyFontFace: "Times New Roman",
  };

  const cover = deck.addSlide();
  cover.background = { color: "FBFAF7" };
  cover.addShape(deck.ShapeType.rect, {
    x: 0,
    y: 0,
    w: 0.18,
    h: 7.5,
    line: { color: "8D5C2C", transparency: 100 },
    fill: { color: "8D5C2C" },
  });
  cover.addShape(deck.ShapeType.line, {
    x: 0.88,
    y: 0.82,
    w: 0,
    h: 5.82,
    line: { color: "C6A57D", width: 1 },
  });
  cover.addText("ARISTO", {
    x: 1.15,
    y: 0.7,
    w: 2.4,
    h: 0.35,
    fontFace: "Times New Roman",
    fontSize: 11,
    bold: true,
    charSpacing: 3.2,
    color: "8D5C2C",
    margin: 0,
  });
  cover.addText(title, {
    x: 1.15,
    y: 1.58,
    w: 10.75,
    h: 2.75,
    fontFace: "Times New Roman",
    fontSize: estimateCoverFontSize(title, 40, 18),
    bold: true,
    color: "181512",
    breakLine: false,
    fit: "shrink",
    valign: "middle",
    margin: 0,
  });
  cover.addShape(deck.ShapeType.line, {
    x: 1.15,
    y: 4.58,
    w: 1.65,
    h: 0,
    line: { color: "8D5C2C", width: 1.4 },
  });
  if (input.query?.trim()) {
    cover.addText(input.query.trim(), {
      x: 1.15,
      y: 4.84,
      w: 9.9,
      h: 0.72,
      fontFace: "Times New Roman",
      fontSize: 14,
      italic: true,
      color: "514940",
      fit: "shrink",
      valign: "top",
      margin: 0,
    });
  }
  const metadata = metadataRows(input)
    .map(([label, value]) => `${label.toUpperCase()}  ${value}`)
    .join("\n");
  cover.addText(metadata, {
    x: 1.15,
    y: input.query?.trim() ? 5.83 : 5.1,
    w: 7.6,
    h: input.query?.trim() ? 0.92 : 1.45,
    fontFace: "Times New Roman",
    fontSize: 9.5,
    color: "514940",
    breakLine: false,
    fit: "shrink",
    margin: 0,
    paraSpaceAfter: 6,
  });
  cover.addText("RESEARCH BRIEF", {
    x: 10.6,
    y: 6.79,
    w: 1.6,
    h: 0.24,
    fontFace: "Times New Roman",
    fontSize: 8,
    bold: true,
    charSpacing: 1.4,
    color: "8D5C2C",
    align: "right",
    margin: 0,
  });

  const totalSlides = segments.length + 1;
  const decorateContentSlide = (
    slide: ReturnType<typeof deck.addSlide>,
    slideTitle: string,
    slideNumber: number,
  ) => {
    slide.background = { color: "FBFAF7" };
    slide.addText(slideTitle, {
      x: 0.86,
      y: 0.42,
      w: 11.15,
      h: 0.82,
      fontFace: "Times New Roman",
      fontSize: 35,
      bold: true,
      color: "191511",
      fit: "shrink",
      margin: 0,
    });
    slide.addShape(deck.ShapeType.line, {
      x: 0.86,
      y: 1.34,
      w: 11.62,
      h: 0,
      line: { color: "C9BBAA", width: 0.8 },
    });
    slide.addText("ARISTO / RESEARCH BRIEF", {
      x: 0.86,
      y: 7.0,
      w: 3.6,
      h: 0.2,
      fontFace: "Times New Roman",
      fontSize: 7.5,
      bold: true,
      charSpacing: 1.2,
      color: "76502A",
      margin: 0,
    });
    slide.addText(`${slideNumber} / ${totalSlides}`, {
      x: 11.55,
      y: 7.0,
      w: 0.9,
      h: 0.2,
      fontFace: "Times New Roman",
      fontSize: 7.5,
      color: "777068",
      align: "right",
      margin: 0,
    });
  };

  segments.forEach((segment, segmentIndex) => {
    const slide = deck.addSlide();
    decorateContentSlide(slide, segment.title, segmentIndex + 2);
    if (segment.type === "text") {
      const slideText = segment.lines.join("\n");
      slide.addText(
        presentationHyperlinkRuns(slideText) as Parameters<typeof slide.addText>[0],
        {
        x: 0.9,
        y: 1.63,
        w: 11.45,
        h: 4.98,
        fontFace: "Times New Roman",
        fontSize: 18,
        color: "332D27",
        breakLine: false,
        fit: "shrink",
        valign: "top",
        margin: 0,
        paraSpaceAfter: 6,
        lineSpacingMultiple: 1.08,
        },
      );
      return;
    }

    const tableRows = [
      segment.headers.map((header) => ({
        text: header,
        options: {
          bold: true,
          color: "2A241E",
          fill: { color: "EEE8DE" },
          valign: "middle" as const,
        },
      })),
      ...segment.rows.map((row) =>
        row.map((cell) => {
          const url = cell.match(/https?:\/\/[^\s)]+/)?.[0];
          return {
            text: cell,
            options: url
              ? { hyperlink: { url }, color: "76502A", underline: true }
              : undefined,
          };
        }),
      ),
    ] as Parameters<typeof slide.addTable>[0];
    const tableHeight = segment.note ? 3.9 : 4.82;
    slide.addTable(tableRows, {
      x: 0.9,
      y: 1.63,
      w: 11.42,
      h: tableHeight,
      fontFace: "Times New Roman",
      fontSize: 16,
      color: "332D27",
      border: { color: "CFC5B8", pt: 0.8 },
      margin: 0.07,
      valign: "top",
      rowH: Math.max(
        0.7,
        (tableHeight - 0.1) / Math.max(2, segment.rows.length + 1),
      ),
      colW: presentationColumnWidths(segment.headers, segment.rows, 11.42),
    });
    if (segment.note) {
      slide.addText(
        presentationHyperlinkRuns(segment.note) as Parameters<typeof slide.addText>[0],
        {
          x: 0.92,
          y: 5.78,
          w: 11.3,
          h: 0.66,
          fontFace: "Times New Roman",
          fontSize: 15,
          italic: true,
          color: "514940",
          fit: "shrink",
          valign: "middle",
          margin: 0,
        },
      );
    }
  });

  const output = await deck.write({ outputType: "blob", compression: true });
  if (output instanceof Blob) return output;
  if (typeof output === "string") {
    return new Blob([output], { type: MIME_TYPES.PPTX });
  }
  if (output instanceof ArrayBuffer) {
    return new Blob([output], { type: MIME_TYPES.PPTX });
  }
  const copy = Uint8Array.from(output as Uint8Array);
  return new Blob([copy.buffer], { type: MIME_TYPES.PPTX });
}

/**
 * Build a downloadable research artifact entirely in memory. The caller owns
 * whether the returned Blob is opened, downloaded, persisted, or discarded.
 */
export async function createResearchArtifact(
  input: ResearchArtifactInput,
): Promise<ResearchArtifact> {
  const format = normalizeFormat(input.format);
  const filename = createResearchFilename(input.title, format);
  let blob: Blob;

  switch (format) {
    case "PDF":
      blob = await createPdfArtifact(input);
      break;
    case "DOCX":
      blob = await createDocxArtifact(input);
      break;
    case "XLSX":
      blob = await createXlsxArtifact(input);
      break;
    case "PPTX":
      blob = await createPptxArtifact(input);
      break;
    case "MD":
      blob = createMarkdownArtifact(input);
      break;
    case "TXT":
      blob = createTextArtifact(input);
      break;
  }

  return {
    blob,
    filename,
    mimeType: MIME_TYPES[format],
  };
}
