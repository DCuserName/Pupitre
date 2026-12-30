import type { Session } from './model';

/** Ce que l'accueil doit montrer à un moment donné. */
export interface DayView {
  /** Les cours en évidence ont-ils lieu maintenant, ou sont-ils les prochains ? */
  moment: 'now' | 'next' | 'none';
  /** Souvent un seul cours, mais deux peuvent avoir lieu en même temps. */
  highlighted: Session[];
  /** Le reste de la journée, cours annulés compris. */
  rest: Session[];
  /** Journée en cours, terminée, ou sans aucun cours. */
  today: 'ongoing' | 'over' | 'free';
}

export function dayView(sessions: Session[], now: Date): DayView {
  const sorted = [...sessions].sort((a, b) => a.start.getTime() - b.start.getTime());
  const planned = sorted.filter((session) => !session.cancelled);

  const current = planned.filter((session) => session.start <= now && now < session.end);
  const highlighted = current.length > 0 ? current : nextSessions(planned, now);

  const plannedToday = planned.filter((session) => isSameDay(session.start, now));
  const rest = sorted.filter(
    (session) =>
      isSameDay(session.start, now) && session.end > now && !highlighted.includes(session),
  );

  return {
    moment: current.length > 0 ? 'now' : highlighted.length > 0 ? 'next' : 'none',
    highlighted,
    rest,
    today: todayState(plannedToday, now),
  };
}

/** Le prochain cours, ou les deux prochains s'ils commencent à la même heure. */
function nextSessions(planned: Session[], now: Date): Session[] {
  const next = planned.find((session) => session.start > now);
  if (!next) return [];
  return planned.filter((session) => session.start.getTime() === next.start.getTime());
}

function todayState(plannedToday: Session[], now: Date): DayView['today'] {
  if (plannedToday.length === 0) return 'free';
  return plannedToday.some((session) => session.end > now) ? 'ongoing' : 'over';
}

export function isSameDay(a: Date, b: Date): boolean {
  return a.toDateString() === b.toDateString();
}
