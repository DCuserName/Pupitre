import { describe, expect, it } from 'vitest';
import { courseLink, HOME_LINK, readRoute } from '../src/router';

describe('adresse de la page', () => {
  it("retrouve le cours écrit dans l'adresse", () => {
    expect(readRoute('#/cours/maths')).toEqual({ screen: 'course', subjectId: 'maths' });
    const odd = 'génie élec/2 %';
    expect(readRoute(courseLink(odd))).toEqual({ screen: 'course', subjectId: odd });
  });

  it("ramène à l'accueil si l'adresse est vide, inconnue ou abîmée", () => {
    for (const hash of ['', HOME_LINK, '#/cours/', '#/cours/a/b', '#/autre', '#/cours/%E0%A4%A']) {
      expect(readRoute(hash)).toEqual({ screen: 'home' });
    }
  });
});
