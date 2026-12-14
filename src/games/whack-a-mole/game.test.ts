import { describe, expect, it } from 'vitest';
import {
  POINTS_PER_MOLE,
  POP_INTERVAL,
  ROUND_SECONDS,
  UP_TIME,
  createState,
  isOnMole,
  popInterval,
  step,
  timeLeft,
  upTime,
  whack,
} from './game';

const first = () => 0;

describe('whack-a-mole', () => {
  it('starts with every mole down, no score and the full clock', () => {
    const state = createState();
    expect(state.holes).toHaveLength(9);
    expect(state.holes.every((h) => h.upFor === 0)).toBe(true);
    expect(state.score).toBe(0);
    expect(timeLeft(state)).toBe(ROUND_SECONDS);
    expect(state.phase).toBe('playing');
  });

  it('pops a mole up from an empty hole when the next pop is due', () => {
    const state = createState();
    step(state, 0.5, first);
    expect(state.holes[0].upFor).toBeGreaterThan(0);
    expect(state.holes.filter((h) => h.upFor > 0)).toHaveLength(1);
  });

  it('drops a mole back down once its time is up', () => {
    const state = createState();
    state.untilNextPop = 100;
    state.holes[0].upFor = 0.2;
    step(state, 0.3, first);
    expect(state.holes[0].upFor).toBe(0);
  });

  it('scores a whack on a mole that is up, and sends it down', () => {
    const state = createState();
    const hole = state.holes[4];
    hole.upFor = 1;
    expect(whack(state, hole.x + 10, hole.y - 10)).toBe(true);
    expect(state.score).toBe(POINTS_PER_MOLE);
    expect(hole.upFor).toBe(0);
  });

  it('scores nothing for a click on an empty hole or the grass', () => {
    const state = createState();
    const hole = state.holes[4];
    expect(whack(state, hole.x, hole.y)).toBe(false);
    hole.upFor = 1;
    expect(whack(state, hole.x + 100, hole.y)).toBe(false);
    expect(state.score).toBe(0);
  });

  it('detects a click on a mole only while it is up', () => {
    const hole = { x: 400, y: 270, upFor: 1, bonk: -1 };
    expect(isOnMole(hole, 420, 250)).toBe(true);
    expect(isOnMole({ ...hole, upFor: 0 }, 420, 250)).toBe(false);
  });

  it('pops moles up more often and for less time as the round goes on', () => {
    expect(popInterval(0)).toBe(POP_INTERVAL.start);
    expect(popInterval(ROUND_SECONDS)).toBe(POP_INTERVAL.end);
    expect(popInterval(ROUND_SECONDS / 2)).toBeLessThan(popInterval(0));
    expect(upTime(0)).toBe(UP_TIME.start);
    expect(upTime(ROUND_SECONDS)).toBe(UP_TIME.end);
  });

  it('ends the round when the clock runs out, with every mole down', () => {
    const state = createState();
    state.holes[2].upFor = 1;
    state.elapsed = ROUND_SECONDS - 0.01;
    step(state, 0.05, first);
    expect(state.phase).toBe('over');
    expect(timeLeft(state)).toBe(0);
    expect(state.holes.every((h) => h.upFor === 0)).toBe(true);
  });

  it('ignores whacks once the round is over', () => {
    const state = createState();
    state.phase = 'over';
    state.holes[0].upFor = 1;
    expect(whack(state, state.holes[0].x, state.holes[0].y)).toBe(false);
    expect(state.score).toBe(0);
  });
});
