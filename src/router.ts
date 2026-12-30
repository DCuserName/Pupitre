// L'écran affiché est écrit dans l'adresse, après le « # ». Le bouton retour du
// navigateur marche donc tout seul, et GitHub Pages n'a rien à savoir.

export type Route = { screen: 'home' } | { screen: 'course'; subjectId: string };

export const HOME_LINK = '#/';

export function courseLink(subjectId: string): string {
  return `#/cours/${encodeURIComponent(subjectId)}`;
}

/** Une adresse inconnue ou abîmée ramène à l'accueil. */
export function readRoute(hash: string): Route {
  const match = /^#\/cours\/([^/]+)$/.exec(hash);
  if (!match) return { screen: 'home' };
  try {
    return { screen: 'course', subjectId: decodeURIComponent(match[1]!) };
  } catch {
    return { screen: 'home' };
  }
}
