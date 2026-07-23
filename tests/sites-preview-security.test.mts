import assert from "node:assert/strict";
import test from "node:test";
import {
  buildRestrictedSitePreviewDocument,
  RESTRICTED_SITE_PREVIEW_CSP,
} from "../app/lib/sites-preview-security.ts";

test("restricted site previews disable executable and remote capabilities", () => {
  assert.match(RESTRICTED_SITE_PREVIEW_CSP, /default-src 'none'/);
  assert.match(RESTRICTED_SITE_PREVIEW_CSP, /script-src 'none'/);
  assert.match(RESTRICTED_SITE_PREVIEW_CSP, /connect-src 'none'/);
  assert.match(RESTRICTED_SITE_PREVIEW_CSP, /frame-src 'none'/);
  assert.match(RESTRICTED_SITE_PREVIEW_CSP, /form-action 'none'/);
});

test("restricted site preview places its policy before imported markup", () => {
  const result = buildRestrictedSitePreviewDocument(`<!doctype html>
    <html>
      <head>
        <meta http-equiv="refresh" content="0;url=https://attacker.test">
        <meta charset="windows-1254">
      </head>
      <body>
        <a href="https://attacker.test/track">leave</a>
        <form action="https://attacker.test/post"></form>
        <script>globalThis.compromised = true</script>
      </body>
    </html>`);

  assert.equal(result.match(/<!doctype/gi)?.length, 1);
  assert.equal(result.match(/Content-Security-Policy/gi)?.length, 1);
  assert.ok(
    result.indexOf("Content-Security-Policy") < result.indexOf("<html>"),
  );
  assert.doesNotMatch(result, /http-equiv="refresh"/i);
  assert.doesNotMatch(result, /\shref\s*=/i);
  assert.doesNotMatch(result, /\saction\s*=/i);
  assert.match(result, /<script>globalThis\.compromised = true<\/script>/);
});
