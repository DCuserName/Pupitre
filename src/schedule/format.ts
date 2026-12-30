// Dates et heures en français, à l'heure de l'appareil.

const dayFormat = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});
const timeFormat = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });

/** « Mercredi 30 décembre » */
export function formatDay(date: Date): string {
  const text = dayFormat.format(date);
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** « 08:30 » */
export function formatTime(date: Date): string {
  return timeFormat.format(date);
}
