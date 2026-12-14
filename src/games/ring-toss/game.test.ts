import { describe, expect, it } from 'vitest';
import {
  FLIGHT_TIME,
  NECK_TOLERANCE,
  RINGS_PER_ROUND,
  SWAY,
  THROWER,
  bottleAt,
  createState,
  step,
  sway,
  toss,
} from './game';

describe('ring toss', () => {
  it('starts with a full set of rings, no score and a grid of bottles', () => {
    const state = createState();
    expect(state.ringsLeft).toBe(RINGS_PER_ROUND);
    expect(state.score).toBe(0);
    expect(state.phase).toBe('playing');
    expect(state.bottles).toHaveLength(12);
  });

  it('uses one ring per toss', () => {
    const state = createState();
    expect(toss(state, 400, 200)).toBe(true);
    expect(state.ringsLeft).toBe(RINGS_PER_ROUND - 1);
    expect(state.rings).toHaveLength(1);
  });

  it('cannot toss once the rings run out', () => {
    const state = createState();
    state.ringsLeft = 0;
    expect(toss(state, 400, 200)).toBe(false);
    expect(state.rings).toHaveLength(0);
  });

  it('never throws behind the player', () => {
    const state = createState();
    toss(state, 400, THROWER.y + 100);
    expect(state.rings[0].toY).toBeLessThan(THROWER.y);
  });

  it('lands the ring off the aim by the sway', () => {
    const state = createState();
    state.time = 0.4;
    toss(state, 400, 200);
    expect(state.rings[0].toX).toBe(400 + sway(state));
    expect(Math.abs(sway(state))).toBeLessThanOrEqual(SWAY);
  });

  it('scores a ring that lands on a bottle neck, once it lands', () => {
    const state = createState();
    const bottle = state.bottles[0];
    toss(state, bottle.x - sway(state), bottle.y);
    step(state, FLIGHT_TIME / 2);
    expect(state.score).toBe(0);
    step(state, FLIGHT_TIME / 2);
    expect(state.score).toBe(bottle.points);
    expect(bottle.ringed).toBe(1);
    expect(state.rings).toHaveLength(0);
  });

  it('scores nothing for a ring that misses every neck', () => {
    const state = createState();
    toss(state, 20 - sway(state), 60);
    step(state, FLIGHT_TIME);
    expect(state.score).toBe(0);
    expect(state.misses).toHaveLength(1);
  });

  it('scores bottles further back higher', () => {
    const { bottles } = createState();
    const back = bottles.reduce((a, b) => (b.y < a.y ? b : a));
    const front = bottles.reduce((a, b) => (b.y > a.y ? b : a));
    expect(back.points).toBeGreaterThan(front.points);
  });

  it('finds a bottle only within the neck tolerance', () => {
    const { bottles } = createState();
    const bottle = bottles[5];
    expect(bottleAt(bottles, bottle.x + NECK_TOLERANCE, bottle.y)).toBe(bottle);
    expect(bottleAt(bottles, bottle.x + NECK_TOLERANCE + 1, bottle.y)).toBeUndefined();
  });

  it('ends the round when the last ring has landed', () => {
    const state = createState();
    state.ringsLeft = 1;
    toss(state, 400, 200);
    step(state, FLIGHT_TIME / 2);
    expect(state.phase).toBe('playing');
    step(state, FLIGHT_TIME);
    expect(state.phase).toBe('over');
  });
});
