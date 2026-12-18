// Private / redacted view: stable aliases instead of names, masked free text.

export function aliasFor(id: string): string {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const code = (h >>> 0).toString(36).toUpperCase().padStart(4, "0").slice(-4);
  return `Card ${code}`;
}

export function maskText(text: string, max = 280): string {
  const masked = text.slice(0, max).replace(/[^\s]/g, "•");
  return text.length > max ? `${masked}…` : masked;
}
