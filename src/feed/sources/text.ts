/** Turns a platform's HTML into plain text. The feed never inserts third-party HTML into the page. */
export function htmlToText(html: string): string {
  const doc = new DOMParser().parseFromString(html.replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>\s*<p>/gi, '\n\n'), 'text/html');
  return (doc.body.textContent ?? '').trim();
}

export function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), max - 30)).trimEnd()}…`;
}

export const daysAgo = (days: number, now = Date.now()): Date => new Date(now - days * 86_400_000);
