import assert from "node:assert/strict";
import test from "node:test";
import { readProjectFile } from "./helpers/source-tree.mjs";

test("the rebuilt package contains only the chat runtime dependencies", async () => {
  const packageJson = JSON.parse(await readProjectFile("package.json"));
  assert.equal(packageJson.name, "cheapgpt");
  assert.ok(packageJson.dependencies["lucide-react"]);
  for (const removed of ["docx", "exceljs", "pdfmake", "pptxgenjs"]) {
    assert.equal(packageJson.dependencies[removed], undefined);
  }
  assert.ok(packageJson.scripts.typecheck);
  assert.ok(packageJson.scripts.test);
});
