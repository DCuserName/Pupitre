import { describe, expect, it } from 'vitest';
import { dayView } from '../src/schedule/day';
import { demoMoments, demoSchedule } from '../src/schedule/demo';
import { formatDay, formatTime } from '../src/schedule/format';
import type { Session } from '../src/schedule/model';

/** Le 5 octobre 2026 est un lundi. */
const at = (time: string, day = 5) => new Date(`2026-10-${String(day).padStart(2, '0')}T${time}:00`);

const session = (id: string, start: string, end: string, extra: Partial<Session> = {}): Session => ({
  id,
  subjectId: id,
  start: at(start),
  end: at(end),
  room: '',
  cancelled: false,
  ...extra,
});

const ids = (sessions: Session[]) => sessions.map(({ id }) => id);

/** Résumé facile à comparer. */
function summary(sessions: Session[], now: Date) {
  const { moment, highlighted, rest, today } = dayView(sessions, now);
  return { moment, highlighted: ids(highlighted), rest: ids(rest), today };
}

describe('dayView', () => {
  // Volontairement dans le désordre : un calendrier n'est pas toujours trié.
  const monday = [
    session('anglais', '13:30', '15:00'),
    session('maths', '08:30', '10:00'),
    session('physique', '10:15', '12:15'),
  ];

  it('met en évidence le cours du moment, puis le reste de la journée', () => {
    expect(summary(monday, at('10:45'))).toEqual({
      moment: 'now',
      highlighted: ['physique'],
      rest: ['anglais'],
      today: 'ongoing',
    });
  });

  it('commence à la première minute du cours et finit à la dernière', () => {
    expect(summary(monday, at('10:15')).highlighted).toEqual(['physique']);
    expect(summary(monday, at('12:15')).highlighted).toEqual(['anglais']);
  });

  it('annonce le prochain cours entre deux cours et avant le premier', () => {
    expect(summary(monday, at('12:45'))).toEqual({
      moment: 'next',
      highlighted: ['anglais'],
      rest: [],
      today: 'ongoing',
    });
    expect(summary(monday, at('07:00')).highlighted).toEqual(['maths']);
  });

  it('annonce le cours du lendemain quand la journée est finie', () => {
    const tomorrow = session('histoire', '09:00', '11:00', {
      start: at('09:00', 6),
      end: at('11:00', 6),
    });
    expect(summary([...monday, tomorrow], at('18:00'))).toEqual({
      moment: 'next',
      highlighted: ['histoire'],
      rest: [],
      today: 'over',
    });
  });

  it('reconnaît un jour sans cours', () => {
    expect(summary(monday, at('11:00', 4)).today).toBe('free');
    expect(summary(monday, at('11:00', 4)).highlighted).toEqual(['maths']);
  });

  it("ne trouve rien quand l'emploi du temps est vide ou terminé", () => {
    const nothing = { moment: 'none', highlighted: [], rest: [] };
    expect(summary([], at('11:00'))).toEqual({ ...nothing, today: 'free' });
    expect(summary(monday, at('18:00'))).toEqual({ ...nothing, today: 'over' });
  });

  it('montre un cours annulé sans jamais le mettre en évidence', () => {
    const cancelled = monday.map((one) => ({ ...one, cancelled: one.id === 'physique' }));
    expect(summary(cancelled, at('10:45'))).toEqual({
      moment: 'next',
      highlighted: ['anglais'],
      rest: ['physique'],
      today: 'ongoing',
    });
  });

  it('compte une journée entièrement annulée comme un jour sans cours', () => {
    const cancelled = monday.map((one) => ({ ...one, cancelled: true }));
    expect(summary(cancelled, at('09:00')).today).toBe('free');
  });

  it('met en évidence deux cours qui ont lieu en même temps', () => {
    const both = [...monday, session('informatique', '10:15', '11:15')];
    expect(summary(both, at('10:45')).highlighted).toEqual(['physique', 'informatique']);
    expect(summary(both, at('10:05')).highlighted).toEqual(['physique', 'informatique']);
    // Le plus court est fini : il ne reste que l'autre.
    expect(summary(both, at('11:30')).highlighted).toEqual(['physique']);
  });
});

describe('dates en français', () => {
  it("écrit le jour et l'heure", () => {
    expect(formatDay(at('08:30'))).toBe('Lundi 5 octobre');
    expect(formatTime(at('08:30'))).toBe('08:30');
  });
});

describe('emploi du temps inventé', () => {
  // Chaque jour de la semaine, pour que la démonstration marche tout le temps.
  const days = Array.from({ length: 7 }, (_, index) => at('01:00', 5 + index));

  it('a toujours un prochain cours, quel que soit le jour', () => {
    for (const day of days) {
      const { sessions } = demoSchedule(day);
      expect(dayView(sessions, day).highlighted.length).toBeGreaterThan(0);
    }
  });

  it('relie chaque séance à une matière', () => {
    const { subjects, sessions } = demoSchedule(at('12:00'));
    const known = subjects.map(({ id }) => id);
    expect(sessions.filter(({ subjectId }) => !known.includes(subjectId))).toEqual([]);
    expect(new Set(ids(sessions)).size).toBe(sessions.length);
  });

  it('propose des moments qui montrent bien le cas annoncé', () => {
    for (const day of days) {
      const { sessions } = demoSchedule(day);
      const results = demoMoments(day).flatMap(({ label, date }) => {
        if (!date) return [];
        const { moment, highlighted, today } = dayView(sessions, date);
        return [[label, moment, highlighted.length, today]];
      });
      expect(results).toEqual([
        ['Pendant un cours', 'now', 1, 'ongoing'],
        ['Entre deux cours', 'next', 1, 'ongoing'],
        ['Deux cours à la fois', 'now', 2, 'ongoing'],
        ['Journée finie', 'next', 1, 'over'],
        ['Jour sans cours', 'next', 1, 'free'],
      ]);
    }
  });
});
