import { describe, expect, it } from 'vitest';
import { DrawingPause } from '../src/pdf/pause';
import { GestureMeter } from '../src/stats';

describe('dessin en pause pendant un geste', () => {
  it('dessine tout de suite hors pause', () => {
    const done: string[] = [];
    new DrawingPause().whenAllowed(() => done.push('page 1'));
    expect(done).toEqual(['page 1']);
  });

  it('attend la fin du geste, puis reprend dans l’ordre, une seule fois', () => {
    const done: string[] = [];
    const pause = new DrawingPause();
    pause.start();
    pause.whenAllowed(() => done.push('page 1'));
    pause.whenAllowed(() => done.push('page 2'));
    expect(done).toEqual([]);

    pause.stop();
    pause.stop();
    expect(done).toEqual(['page 1', 'page 2']);
  });
});

describe('mesures d’un geste', () => {
  it('compte les images par seconde et la plus longue pause', () => {
    const meter = new GestureMeter();
    for (const time of [1000, 1010, 1020, 1080, 1100]) meter.addFrame(time);
    expect(meter.report().framesPerSecond).toBeCloseTo(40);
    expect(meter.report().longestPause).toBe(60);
  });

  it('retient le plus grand défilement du navigateur', () => {
    const meter = new GestureMeter();
    for (const distance of [0, 12, 5]) meter.addBrowserScroll(distance);
    expect(meter.report().browserScroll).toBe(12);
  });

  it('reste à zéro pour un geste trop court', () => {
    expect(new GestureMeter().report()).toEqual({
      framesPerSecond: 0,
      longestPause: 0,
      browserScroll: 0,
    });
  });
});
