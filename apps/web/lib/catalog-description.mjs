function decodeEntity(entity) {
  const named = {
    amp: "&",
    apos: "'",
    gt: ">",
    lt: "<",
    nbsp: " ",
    quot: '"',
  };
  if (named[entity.toLowerCase()]) return named[entity.toLowerCase()];

  const numeric = entity.match(/^#(?:x([0-9a-f]+)|([0-9]+))$/i);
  if (!numeric) return entity;
  const codePoint = numeric[1] ? Number.parseInt(numeric[1], 16) : Number.parseInt(numeric[2], 10);
  if (!Number.isInteger(codePoint) || codePoint <= 0 || codePoint > 0x10ffff) return "";
  return String.fromCodePoint(codePoint);
}

export function descriptionToText(value) {
  if (typeof value !== "string") return "";

  return value
    .replace(/<(script|style|iframe|object|embed)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ")
    .replace(/<br\b[^>]*\/?>|<\/(?:p|div|li|h[1-6])\s*>/gi, "\n")
    .replace(/<[^>]*>/g, " ")
    .replace(/&(#(?:x[0-9a-f]+|[0-9]+)|amp|apos|gt|lt|nbsp|quot);/gi, (_, entity) => decodeEntity(entity))
    .replace(/[ \t\f\v]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
