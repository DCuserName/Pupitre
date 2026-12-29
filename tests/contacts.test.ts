import { describe, expect, it } from 'vitest';
import { canDraw, PALM_RADIUS, touchRole } from '../src/contacts';

const penAway = { isDown: false, elapsed: Infinity };
const finger = { touchType: 'direct', radius: 20 };

describe('touchRole', () => {
  it('reconnaît le stylet dans Safari', () => {
    expect(touchRole({ touchType: 'stylus', radius: 0 }, penAway, 500)).toBe('pen');
  });

  it('laisse le doigt naviguer quand le stylet est rangé', () => {
    expect(touchRole(finger, penAway, 500)).toBe('finger');
  });

  it("ignore la main pendant l'écriture", () => {
    expect(touchRole(finger, { isDown: true, elapsed: 0 }, 500)).toBe('palm');
  });

  it('ignore la main entre deux mots, puis rend la navigation au doigt', () => {
    expect(touchRole(finger, { isDown: false, elapsed: 499 }, 500)).toBe('palm');
    expect(touchRole(finger, { isDown: false, elapsed: 500 }, 500)).toBe('finger');
  });

  it('ignore un contact trop large pour un doigt', () => {
    expect(touchRole({ radius: PALM_RADIUS + 1 }, penAway, 500)).toBe('palm');
  });
});

describe('canDraw', () => {
  it('le doigt n’écrit jamais', () => {
    expect(canDraw({ pointerType: 'touch', button: 0 })).toBe(false);
  });

  it('le stylet et la souris écrivent, sauf avec un bouton secondaire', () => {
    expect(canDraw({ pointerType: 'pen', button: 0 })).toBe(true);
    expect(canDraw({ pointerType: 'mouse', button: 0 })).toBe(true);
    expect(canDraw({ pointerType: 'mouse', button: 2 })).toBe(false);
  });
});
