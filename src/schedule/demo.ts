// Emploi du temps entièrement inventé, en attendant l'import d'un calendrier
// (étape 3). Ce fichier et DemoBar.svelte disparaîtront alors.
import type { Schedule, Session, Subject } from './model';

const subjects: Subject[] = [
  { id: 'maths', name: 'Mathématiques', color: '#3d6fb4' },
  { id: 'physique', name: 'Physique', color: '#b4543d' },
  { id: 'histoire', name: 'Histoire', color: '#8a6a1f' },
  { id: 'anglais', name: 'Anglais', color: '#2f7d5b' },
  { id: 'informatique', name: 'Informatique', color: '#6b4fa3' },
];

type Slot = [subjectId: string, start: string, end: string, room: string, cancelled?: 'annulé'];

/** Du lundi au vendredi. */
const week: Slot[][] = [
  [
    ['maths', '08:30', '10:00', 'Salle B204'],
    ['physique', '10:15', '12:15', 'Amphi 2'],
    ['anglais', '13:30', '15:00', 'Salle C3', 'annulé'],
    ['histoire', '15:15', '16:45', 'Salle A12'],
  ],
  [
    ['informatique', '08:30', '11:30', 'Salle info 1'],
    ['maths', '13:30', '15:30', 'Salle B204'],
  ],
  [
    ['physique', '08:30', '10:00', 'Amphi 2'],
    ['anglais', '10:15', '11:45', 'Salle C3'],
    ['informatique', '10:15', '12:15', 'Salle info 2'],
  ],
  [
    ['histoire', '09:00', '11:00', 'Salle A12'],
    ['physique', '13:30', '17:30', 'Labo 4'],
  ],
  [
    ['maths', '08:30', '10:30', 'Amphi 1'],
    ['anglais', '10:45', '12:15', ''],
  ],
];

/** Semaine en cours et suivante : il y a toujours un prochain cours. */
export function demoSchedule(today: Date): Schedule {
  const sessions = [0, 7].flatMap((shift) =>
    week.flatMap((slots, day) =>
      slots.map(([subjectId, start, end, room, cancelled], index): Session => ({
        id: `demo-${shift + day}-${index}`,
        subjectId,
        start: weekDate(today, shift + day, start),
        end: weekDate(today, shift + day, end),
        room,
        cancelled: cancelled !== undefined,
      })),
    ),
  );
  return { subjects, sessions };
}

export interface DemoMoment {
  label: string;
  /** Heure à simuler, ou null pour l'heure réelle. */
  date: Date | null;
}

/** Moments à essayer sans attendre la bonne heure. */
export function demoMoments(today: Date): DemoMoment[] {
  return [
    { label: 'Heure réelle', date: null },
    { label: 'Pendant un cours', date: weekDate(today, 0, '10:45') },
    { label: 'Entre deux cours', date: weekDate(today, 0, '12:45') },
    { label: 'Deux cours à la fois', date: weekDate(today, 2, '10:45') },
    { label: 'Journée finie', date: weekDate(today, 0, '18:00') },
    { label: 'Jour sans cours', date: weekDate(today, 5, '11:00') },
  ];
}

/** @param day 0 pour le lundi de la semaine de `today` */
function weekDate(today: Date, day: number, time: string): Date {
  const [hours, minutes] = time.split(':').map(Number) as [number, number];
  const sinceMonday = (today.getDay() + 6) % 7;
  return new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate() - sinceMonday + day,
    hours,
    minutes,
  );
}
