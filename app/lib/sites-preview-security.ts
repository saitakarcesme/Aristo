export const RESTRICTED_SITE_PREVIEW_CSP = [
  "default-src 'none'",
  "base-uri 'none'",
  "connect-src 'none'",
  "font-src data:",
  "form-action 'none'",
  "frame-src 'none'",
  "img-src data:",
  "media-src data:",
  "object-src 'none'",
  "script-src 'none'",
  "style-src 'unsafe-inline'",
  "worker-src 'none'",
].join("; ");

const DOCTYPE_PATTERN = /<!doctype\b[^>]*>/gi;
const META_PATTERN = /<meta\b[^>]*>/gi;
const NAVIGATION_ATTRIBUTE_PATTERN =
  /\s(?:action|formaction|href|ping)\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi;

/**
 * Builds a display-only document for an iframe that does not execute scripts
 * or contact remote origins. The iframe must still be mounted with an empty
 * sandbox attribute so the browser enforces the same boundary independently.
 */
export function buildRestrictedSitePreviewDocument(source: string) {
  const restrictedSource = source
    .replace(DOCTYPE_PATTERN, "")
    .replace(META_PATTERN, "")
    .replace(NAVIGATION_ATTRIBUTE_PATTERN, "");

  return `<!doctype html>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="${RESTRICTED_SITE_PREVIEW_CSP}">
${restrictedSource}`;
}
