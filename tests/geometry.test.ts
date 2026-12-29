import { describe, expect, it } from 'vitest';
import {
  canvasSize,
  clampScale,
  clientToPage,
  contains,
  MAX_SCALE,
  MIN_SCALE,
  scrollAfterZoom,
  visibleArea,
  zoomAnchor,
  zoomTranslation,
} from '../src/geometry';

const a4 = { width: 595, height: 842 };

describe('clientToPage', () => {
  it('donne la même position sur la page à tous les zooms', () => {
    const normal = clientToPage(100 + 297.5, 50 + 421, { left: 100, top: 50, ...a4 }, a4);
    const doubled = clientToPage(
      -30 + 595,
      -200 + 842,
      { left: -30, top: -200, width: 1190, height: 1684 },
      a4,
    );
    expect(normal).toEqual([297.5, 421]);
    expect(doubled).toEqual([297.5, 421]);
  });
});

describe('canvasSize', () => {
  it("suit la finesse de l'écran", () => {
    expect(canvasSize(600, 800, 2, 8_000_000)).toEqual({ width: 1200, height: 1600 });
  });

  it('reste sous le plafond et garde les proportions', () => {
    const { width, height } = canvasSize(3000, 4000, 2, 8_000_000);
    expect(width * height).toBeLessThanOrEqual(8_000_000);
    expect(width / height).toBeCloseTo(0.75, 2);
  });

  it("ne perd pas un pixel à cause d'une erreur d'arrondi", () => {
    expect(canvasSize(399.9999999, 100, 2, 8_000_000)).toEqual({ width: 800, height: 200 });
  });
});

describe('partie visible de la page', () => {
  // Page A4 agrandie 3 fois, avec un écran d'iPad 13 pouces posé au milieu.
  const screen = { left: 0, top: 60, width: 1024, height: 1306 };
  const page = { left: -300, top: -500, width: 595 * 3, height: 842 * 3 };

  it("donne la zone de la page qui est à l'écran, en points PDF", () => {
    const area = visibleArea(page, screen, 0, a4)!;
    expect(area.left).toBeCloseTo(300 / 3);
    expect(area.top).toBeCloseTo(560 / 3);
    expect(area.width).toBeCloseTo(1024 / 3);
    expect(area.height).toBeCloseTo(1306 / 3);
  });

  it('ajoute une marge sans dépasser de la page', () => {
    const area = visibleArea({ ...page, left: 0, top: 60 }, screen, 100, a4)!;
    expect([area.left, area.top]).toEqual([0, 0]);
    expect(area.width).toBeCloseTo(1124 / 3);
    expect(area.height).toBeCloseTo(1406 / 3);
  });

  it("ne renvoie rien pour une page hors de l'écran", () => {
    expect(visibleArea({ ...page, top: 5000 }, screen, 100, a4)).toBeNull();
  });

  it('dessine cette zone en pleine finesse, marge comprise', () => {
    const area = visibleArea(page, screen, 100, a4)!;
    const { width } = canvasSize(area.width * 3, area.height * 3, 2, 8_000_000);
    expect(width).toBe((1024 + 200) * 2);
  });

  it("n'est redessinée que si l'écran sort de la zone déjà dessinée", () => {
    const drawn = visibleArea(page, screen, 100, a4)!;
    const after = (scroll: number) =>
      visibleArea({ ...page, top: page.top - scroll }, screen, 0, a4)!;
    expect(contains(drawn, after(0))).toBe(true);
    expect(contains(drawn, after(90))).toBe(true);
    expect(contains(drawn, after(150))).toBe(false);
  });
});

describe('zoom à deux doigts', () => {
  it("borne l'agrandissement", () => {
    expect(clampScale(100)).toBe(MAX_SCALE);
    expect(clampScale(0.01)).toBe(MIN_SCALE);
  });

  it('garde le point du document entre les doigts', () => {
    const point = 300;
    const scroll = 1200;
    const offset = 40;
    const anchor = zoomAnchor(point, scroll, offset);

    // Pendant le geste : position à l'écran du point visé.
    const moved = 340;
    const translation = zoomTranslation(anchor, 1.5, moved, scroll, offset);
    expect(offset + translation + 1.5 * anchor - scroll).toBeCloseTo(moved);

    // Après le geste : le document est agrandi et la marge a disparu.
    const newScroll = scrollAfterZoom(anchor, 1.5, moved, 0);
    expect(1.5 * anchor - newScroll).toBeCloseTo(moved);
  });
});
