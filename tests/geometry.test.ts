import { describe, expect, it } from 'vitest';
import {
  canvasSize,
  clampScale,
  clientToPage,
  MAX_SCALE,
  MIN_SCALE,
  scrollAfterZoom,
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
