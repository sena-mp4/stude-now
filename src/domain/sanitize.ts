const CONTROL_CHARS_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const SCRIPT_STYLE_RE = /<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi;
const HTML_TAG_RE = /<[^>]*>/g;

export function sanitizeText(input: string, maxLength = 20000): string {
  const withoutScripts = input.replace(SCRIPT_STYLE_RE, " ");
  const withoutTags = withoutScripts.replace(HTML_TAG_RE, " ");
  const withoutControl = withoutTags.replace(CONTROL_CHARS_RE, "");
  return withoutControl.replace(/\r\n/g, "\n").trim().slice(0, maxLength);
}

export function normalizeForMatch(input: string): string {
  return input
    .normalize("NFC")
    .replace(/\u00AD/g, "")
    .replace(/\u00A0/g, " ")
    .replace(/([a-zà-ÿA-ZÀ-Ÿ])-\s+([a-zà-ÿA-ZÀ-Ÿ])/g, "$1$2")
    .replace(/[“”«»]/g, '"')
    .replace(/[‘’´]/g, "'")
    .replace(/[–—]/g, "-")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function slugify(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}
