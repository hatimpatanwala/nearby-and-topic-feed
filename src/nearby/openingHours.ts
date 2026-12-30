import OpeningHours from 'opening_hours';

export type OpenState = { state: 'open' | 'closed'; detail?: string } | { state: 'unknown' };

const time = (date: Date): string => date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

/**
 * Reads OpenStreetMap's opening-hours format ("Mo-Sa 09:00-21:00").
 * Uses the viewer's clock, so it is only exact for places in the viewer's own time zone.
 */
export function openState(hours: string | undefined, now = new Date()): OpenState {
  if (!hours) return { state: 'unknown' };
  try {
    const parsed = new OpeningHours(hours);
    if (parsed.getUnknown(now)) return { state: 'unknown' };
    const open = parsed.getState(now);
    const next = parsed.getNextChange(now);
    const soon = next && next.getTime() - now.getTime() < 24 * 3_600_000;
    return { state: open ? 'open' : 'closed', detail: soon ? `${open ? 'closes' : 'opens'} ${time(next)}` : undefined };
  } catch {
    return { state: 'unknown' }; // Free-text or malformed hours.
  }
}
