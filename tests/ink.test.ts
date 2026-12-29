import { describe, expect, it } from 'vitest';
import { readPredicted, readSamples } from '../src/ink/samples';
import { strokeOutline } from '../src/ink/shape';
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
  const event = { clientX: 3, clientY: 4, pressure: 0.5 };

  it('récupère tous les points groupés', () => {
    const grouped = [{ clientX: 1, clientY: 2, pressure: 0.4 }, event];
    expect(readSamples({ ...event, getCoalescedEvents: () => grouped })).toEqual(grouped);
  });

  it("se contente du point principal s'il n'y a rien d'autre", () => {
    expect(readSamples(event)).toEqual([event]);
    expect(readSamples({ ...event, getCoalescedEvents: () => [] })).toHaveLength(1);
    expect(readPredicted(event)).toEqual([]);
  });
});

describe('StrokeBuilder', () => {
  it('corrige la pression nulle du premier contact', () => {
    const builder = new StrokeBuilder();
    builder.add(0, 0, 0);
    builder.add(1, 0, 0.2);
    builder.add(2, 0, 0.3);
    expect(builder.points.map((point) => point[2])).toEqual([0.2, 0.2, 0.3]);
  });

  it('garde une pression moyenne pour un stylet sans capteur', () => {
    const builder = new StrokeBuilder();
    builder.add(0, 0, 0);
    builder.add(1, 0, 0);
    expect(builder.points.map((point) => point[2])).toEqual([0.5, 0.5]);
  });

  it('ignore les points répétés', () => {
    const builder = new StrokeBuilder();
    builder.add(5, 5, 0.5);
    builder.add(5, 5, 0.6);
    expect(builder.points).toHaveLength(1);
  });

  it("n'enregistre jamais les points devinés", () => {
    const builder = new StrokeBuilder();
    builder.add(0, 0, 0.4);
    expect(builder.withPredicted([[1, 1]])).toEqual([
      [0, 0, 0.4],
      [1, 1, 0.4],
    ]);
    expect(builder.points).toHaveLength(1);
  });
});

describe('strokeOutline', () => {
  it('dessine un point visible quand on tape une fois (point sur un i)', () => {
    const { left, right, top, bottom } = bounds(strokeOutline([[10, 10, 0.5]], style));
    expect(right - left).toBeGreaterThan(1);
    expect(bottom - top).toBeGreaterThan(1);
    expect((left + right) / 2).toBeCloseTo(10, 0);
  });

  it('va jusque sous la pointe du stylet', () => {
    const points = Array.from({ length: 30 }, (_, i): StrokePoint => [i, 0, 0.5]);
    expect(bounds(strokeOutline(points, style)).right).toBeGreaterThanOrEqual(29);
  });

  it('garde la forme des toutes petites lettres', () => {
    // Crochet haut de 2 points à la fin d'un trait : perfect-freehand l'efface
    // si on lui donne directement des points PDF.
    const hook: StrokePoint[] = [];
    for (let x = 0; x <= 6; x += 0.25) hook.push([x, 0, 0.5]);
    for (let y = 0.25; y <= 2; y += 0.25) hook.push([6, y, 0.5]);

    const corner = strokeOutline(hook, { ...style, size: 0.6, streamline: 0 });
    const reachesCorner = corner.some(([x, y]) => x > 5.9 && y < 0.3);
    expect(reachesCorner).toBe(true);
  });

  it("s'épaissit avec la pression", () => {
    const line = (pressure: number) =>
      Array.from({ length: 20 }, (_, i): StrokePoint => [i, 0, pressure]);
    const height = (pressure: number) => {
      const { top, bottom } = bounds(strokeOutline(line(pressure), style));
      return bottom - top;
    };
    expect(height(0.9)).toBeGreaterThan(height(0.1) * 1.5);
  });
});

describe('StrokeMeter', () => {
  it("résume un trait d'une demi-seconde", () => {
    const meter = new StrokeMeter('pen', 1000);
    for (let i = 0; i < 120; i++) meter.addPoint(i === 0 ? 0.1 : 0.6);
    meter.addEvent(4);
    meter.addEvent(2);
    meter.addDraw(1, 4);
    meter.addDraw(3, 6);

    const report = meter.report(1500, false);
    expect(report.pointsPerSecond).toBe(240);
    expect(report.maxGrouped).toBe(4);
    expect([report.minPressure, report.maxPressure]).toEqual([0.1, 0.6]);
    expect([report.drawTime, report.waitTime]).toEqual([2, 5]);
  });
});
