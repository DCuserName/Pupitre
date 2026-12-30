import { describe, expect, it } from 'vitest';
import { pointAhead, recentSamples } from '../src/ink/lead';
import { readPredicted, readSamples } from '../src/ink/samples';
import { strokeShape } from '../src/ink/shape';
import type { StrokePoint, StrokeStyle } from '../src/ink/stroke';
import { StrokeBuilder } from '../src/ink/strokeBuilder';
import { StrokeMeter } from '../src/stats';

const style: StrokeStyle = {
  color: '#000000',
  size: 1.6,
  streamline: 0.35,
  simulatePressure: false,
};

function bounds(outline: [number, number][]) {
  const xs = outline.map(([x]) => x);
  const ys = outline.map(([, y]) => y);
  return {
    left: Math.min(...xs),
    right: Math.max(...xs),
    top: Math.min(...ys),
    bottom: Math.max(...ys),
  };
}

describe('readSamples', () => {
  const sample = (clientX: number, timeStamp: number) => ({
    clientX,
    clientY: 4,
    pressure: 0.5,
    timeStamp,
  });
  const event = sample(4, 40);
  const read = (grouped: ReturnType<typeof sample>[], since = -Infinity) => {
    const result = readSamples({ ...event, getCoalescedEvents: () => grouped }, since);
    return { x: result.samples.map(({ clientX }) => clientX), disordered: result.disordered };
  };

  it('récupère tous les points groupés', () => {
    expect(read([sample(1, 10), sample(2, 20), event])).toEqual({ x: [1, 2, 4], disordered: 0 });
  });

  it("remet les points dans l'ordre", () => {
    expect(read([event, sample(1, 10), sample(2, 20)])).toEqual({ x: [1, 2, 4], disordered: 2 });
  });

  it('écarte les points déjà reçus', () => {
    expect(read([sample(1, 10), sample(2, 20), event], 20)).toEqual({ x: [2, 4], disordered: 1 });
  });

  it('garde toujours au moins le point principal', () => {
    expect(readSamples(event, -Infinity).samples).toEqual([event]);
    expect(read([])).toEqual({ x: [4], disordered: 0 });
    expect(read([sample(1, 0)], 30).x).toEqual([4]);
    expect(readPredicted(event)).toEqual([]);
  });
});

describe('avance devant la pointe', () => {
  /** Un point toutes les 4 ms, comme un stylet à 250 points par seconde. */
  const path = (...positions: [number, number][]) =>
    positions.map(([clientX, clientY], index) => ({
      clientX,
      clientY,
      pressure: 0.24,
      timeStamp: 1000 + index * 4,
    }));
  const straight = path([0, 0], [2, 0], [4, 0], [6, 0], [8, 0]);

  it('prolonge un geste régulier de la durée demandée', () => {
    // 2 px toutes les 4 ms, soit 5 px de plus en 10 ms.
    const ahead = pointAhead(straight, 10)!;
    expect(ahead.clientX).toBeCloseTo(13);
    expect(ahead.clientY).toBeCloseTo(0);
  });

  it('ne prolonge pas un angle droit', () => {
    const corner = path([0, 0], [2, 0], [4, 0], [4, 2], [4, 4]);
    const ahead = pointAhead(corner, 20)!;
    expect([ahead.clientX, ahead.clientY]).toEqual([4, 4]);
  });

  it('prolonge moins un geste qui ralentit', () => {
    const slowing = path([0, 0], [3, 0], [6, 0], [7, 0], [8, 0]);
    const steady = path([4, 0], [5, 0], [6, 0], [7, 0], [8, 0]);
    expect(pointAhead(slowing, 20)!.clientX).toBeLessThan(pointAhead(steady, 20)!.clientX);
  });

  it("n'ajoute rien sans avance demandée, ni au tout début du trait", () => {
    expect(pointAhead(straight, 0)).toBeNull();
    expect(pointAhead(straight.slice(0, 2), 20)).toBeNull();
    expect(pointAhead(path([5, 5], [5, 5], [5, 5]), 20)).toBeNull();
  });

  it('ne garde que les derniers instants du geste', () => {
    const long = path(...Array.from({ length: 50 }, (_, i): [number, number] => [i, 0]));
    expect(recentSamples(long).map(({ clientX }) => clientX)).toEqual([43, 44, 45, 46, 47, 48, 49]);
  });
});

describe('StrokeBuilder', () => {
  it('corrige la pression nulle du premier contact', () => {
    const builder = new StrokeBuilder(0.1);
    builder.add(0, 0, 0);
    builder.add(1, 0, 0.2);
    builder.add(2, 0, 0.3);
    expect(builder.points.map((point) => point[2])).toEqual([0.2, 0.2, 0.3]);
  });

  it('garde une pression moyenne pour un stylet sans capteur', () => {
    const builder = new StrokeBuilder(0.1);
    builder.add(0, 0, 0);
    builder.add(1, 0, 0);
    expect(builder.points.map((point) => point[2])).toEqual([0.5, 0.5]);
  });

  it('écarte les points collés au précédent, sans perdre un geste lent', () => {
    const builder = new StrokeBuilder(0.1);
    const kept = [0, 0.04, 0.02, 0.08, 0.12].map((x) => builder.add(x, 0, 0.5));
    expect(kept).toEqual([true, false, false, false, true]);
    expect(builder.points.map(([x]) => x)).toEqual([0, 0.12]);
  });

  it("n'enregistre jamais les points devinés", () => {
    const builder = new StrokeBuilder(0.1);
    builder.add(0, 0, 0.4);
    expect(builder.withPredicted([[1, 1]])).toEqual([
      [0, 0, 0.4],
      [1, 1, 0.4],
    ]);
    expect(builder.points).toHaveLength(1);
  });
});

describe('contour du trait', () => {
  it('dessine un point visible quand on tape une fois (point sur un i)', () => {
    const { left, right, top, bottom } = bounds(strokeShape([[10, 10, 0.5]], style).outline);
    expect(right - left).toBeGreaterThan(1);
    expect(bottom - top).toBeGreaterThan(1);
    expect((left + right) / 2).toBeCloseTo(10, 0);
  });

  it('va jusque sous la pointe du stylet', () => {
    const points = Array.from({ length: 30 }, (_, i): StrokePoint => [i, 0, 0.5]);
    expect(bounds(strokeShape(points, style).outline).right).toBeGreaterThanOrEqual(29);
  });

  it('garde la forme des toutes petites lettres', () => {
    // Crochet haut de 2 points à la fin d'un trait : perfect-freehand l'efface
    // si on lui donne directement des points PDF.
    const hook: StrokePoint[] = [];
    for (let x = 0; x <= 6; x += 0.25) hook.push([x, 0, 0.5]);
    for (let y = 0.25; y <= 2; y += 0.25) hook.push([6, y, 0.5]);

    const { outline } = strokeShape(hook, { ...style, size: 0.6, streamline: 0 });
    const reachesCorner = outline.some(([x, y]) => x > 5.9 && y < 0.3);
    expect(reachesCorner).toBe(true);
  });

  it("s'épaissit avec la pression", () => {
    const height = (pressure: number) => {
      const line = Array.from({ length: 20 }, (_, i): StrokePoint => [i, 0, pressure]);
      const { top, bottom } = bounds(strokeShape(line, style).outline);
      return bottom - top;
    };
    expect(height(0.9)).toBeGreaterThan(height(0.1) * 1.5);
  });
});

describe('ligne continue au cœur du trait', () => {
  it('passe par tous les points, même quand la pointe recule', () => {
    // Ce genre d'ordre laisse des trous dans le contour (premier essai sur iPad).
    const backwards = [0, 2, 1, 4, 3, 6, 5].map((x): StrokePoint => [x, 0, 0.24]);
    const { center } = strokeShape(backwards, { ...style, size: 0.6, streamline: 0 });
    expect(center.map(([x]) => x)).toEqual([0, 2, 1, 4, 3, 6, 5]);
  });

  it("n'est jamais plus large que le trait, même sans appuyer", () => {
    const light = Array.from({ length: 20 }, (_, i): StrokePoint => [i, 0, 0.001]);
    const { outline, coreWidth } = strokeShape(light, style);
    const { top, bottom } = bounds(outline);
    expect(coreWidth).toBeGreaterThan(0);
    expect(coreWidth).toBeLessThanOrEqual(bottom - top);
  });
});

describe('StrokeMeter', () => {
  it("résume un trait d'une demi-seconde", () => {
    const meter = new StrokeMeter('pen', 1000);
    for (let i = 0; i < 120; i++) meter.addPoint(i === 0 ? 0.1 : 0.6, i % 10 !== 0);
    meter.addEvent(4);
    meter.addEvent(2);
    meter.addDisordered(3);
    meter.addDraw(1, 4);
    meter.addDraw(3, 6);
    meter.addBrowserLead(16);
    meter.addBrowserLead(8);

    const report = meter.report(1500, false);
    expect(report.browserLead).toBe(16);
    expect(report.pointsPerSecond).toBe(240);
    expect(report.maxGrouped).toBe(4);
    expect([report.tooClose, report.disordered]).toEqual([12, 3]);
    expect([report.minPressure, report.maxPressure]).toEqual([0.1, 0.6]);
    expect([report.drawTime, report.waitTime]).toEqual([2, 5]);
  });
});
