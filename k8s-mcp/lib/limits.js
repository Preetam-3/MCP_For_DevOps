const DEFAULT_MAX_LINES = 200;
const DEFAULT_MAX_BYTES = 50 * 1024;

export function capText(text, maxLines = DEFAULT_MAX_LINES, maxBytes = DEFAULT_MAX_BYTES) {
  const lines = String(text).split("\n", maxLines + 1);
  const bytes = Buffer.from(lines.slice(0, maxLines).join("\n"), "utf8");
  if (lines.length <= maxLines && bytes.length <= maxBytes) return bytes.toString();

  const notice = "\n\n[TRUNCATED]";
  if (maxBytes < Buffer.byteLength(notice)) return "".padEnd(Math.max(0, maxBytes), ".");
  let end = Math.min(bytes.length, maxBytes - Buffer.byteLength(notice));
  while ((bytes[end] & 0xc0) === 0x80) end--;
  return bytes.toString("utf8", 0, end) + notice;
}
