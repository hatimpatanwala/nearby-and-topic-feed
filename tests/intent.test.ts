import { describe, expect, it } from 'vitest';
import { parseIntent } from '../src/nearby/intent';

const category = (query: string) => {
  const { target } = parseIntent(query);
  return target.kind === 'category' ? target.category.id : target.kind;
};

describe('parseIntent', () => {
  it.each([
    ['pharmacies near me', 'pharmacy'],
    ['I have a toothache', 'dentist'],
    ['somewhere to fix my phone', 'electronics'],
    ['flat tyre, need help', 'mechanic'],
    ['I need cash', 'atm'],
    ['where can I get a haircut', 'salon'],
    ['café', 'cafe'],
    ['dry cleaning', 'laundry'],
    ['near a good dentist', 'dentist'],
    ['gyms', 'gym'],
  ])('understands "%s"', (query, expected) => expect(category(query)).toBe(expected));

  it('reads a place, a distance and "open now" from one sentence', () => {
    const intent = parseIntent('coffee open now within 2 km in Koregaon Park, Pune');
    expect(category('coffee open now within 2 km in Koregaon Park, Pune')).toBe('cafe');
    expect(intent).toMatchObject({ place: 'koregaon park, pune', radiusM: 2000, openNow: true });
  });

  it('does not treat "near me" or "in my area" as a place name', () => {
    expect(parseIntent('hotels near me').place).toBeUndefined();
    expect(parseIntent('hotels in my area').place).toBeUndefined();
  });

  it('understands metres and keeps distances within sensible limits', () => {
    expect(parseIntent('atm within 500 m').radiusM).toBe(500);
    expect(parseIntent('atm within 900 km').radiusM).toBe(20_000);
  });

  it('falls back to a name search, and to nothing when only filler words are typed', () => {
    expect(parseIntent('find Croma near me').target).toEqual({ kind: 'name', text: 'croma' });
    expect(parseIntent('something near me').target).toEqual({ kind: 'empty' });
    expect(parseIntent('').target).toEqual({ kind: 'empty' });
  });
});
