import { describe, expect, it } from 'vitest';
import {
  CASTS,
  DROP_TIME,
  DUCK_SPEED,
  DUCK_VALUES,
  HOOK,
  RAISE_TIME,
  RETURN_ANGLE,
  cast,
  createState,
  duckPosition,
  duckUnderHook,
  step,
  type HookADuckState,
} from './game';

/** The angle round the loop that sits right under the hook. */
const UNDER_HOOK = Math.PI / 2;

/** A state with one duck that reaches the hook just as the hook reaches the water. */
function oneDuck(value: number, angle = UNDER_HOOK - DUCK_SPEED * DROP_TIME): HookADuckState {
  const state = createState();
  state.ducks = [{ angle, value, out: false }];
  return state;
}

/** Steps through a whole cast: down to the water and back up. */
function finishCast(state: HookADuckState) {
  step(state, DROP_TIME);
  step(state, RAISE_TIME);
}

describe('hook a duck', () => {
  it('starts with every cast left and no score', () => {
    const state = createState();
    expect(state.casts).toBe(CASTS);
    expect(state.score).toBe(0);
    expect(state.phase).toBe('playing');
    expect(state.hook.motion).toBe('up');
  });

  it('puts one duck in the stream for every number', () => {
    const state = createState(() => 0.5);
    expect(state.ducks.map((d) => d.value).sort((a, b) => a - b)).toEqual(
      [...DUCK_VALUES].sort((a, b) => a - b),
    );
  });

  it('floats the ducks round the loop', () => {
    const state = createState();
    state.ducks = [{ angle: 0, value: 5, out: false }];
    step(state, 1);
    expect(state.ducks[0].angle).toBeCloseTo(DUCK_SPEED);
  });

  it('places the duck under the hook at the front of the stream', () => {
    const { x, y } = duckPosition({ angle: UNDER_HOOK, value: 5, out: false });
    expect(x).toBeCloseTo(HOOK.x);
    expect(y).toBeCloseTo(HOOK.water);
  });

  it('uses one cast each time the hook goes down', () => {
    const state = createState();
    expect(cast(state)).toBe(true);
    expect(state.casts).toBe(CASTS - 1);
    expect(state.hook.motion).toBe('lowering');
  });

  it('cannot cast again until the hook is back up', () => {
    const state = createState();
    cast(state);
    expect(cast(state)).toBe(false);
    expect(state.casts).toBe(CASTS - 1);
  });

  it('cannot cast once every cast is used', () => {
    const state = createState();
    state.casts = 0;
    expect(cast(state)).toBe(false);
  });

  it('scores the number on the base of a duck it catches', () => {
    const state = oneDuck(25);
    cast(state);
    finishCast(state);
    expect(state.score).toBe(25);
    expect(state.hook.motion).toBe('up');
  });

  it('scores nothing when no duck is under the hook', () => {
    const state = oneDuck(25, UNDER_HOOK + 1);
    cast(state);
    finishCast(state);
    expect(state.score).toBe(0);
    expect(state.ducks[0].out).toBe(false);
  });

  it('takes a caught duck out of the stream so it cannot be caught twice', () => {
    const state = oneDuck(10);
    cast(state);
    step(state, DROP_TIME);
    expect(state.hook.caught?.value).toBe(10);
    expect(duckUnderHook(state.ducks)).toBeUndefined();
  });

  it('puts a caught duck back in when its place passes the far side', () => {
    const state = oneDuck(10);
    cast(state);
    finishCast(state);
    expect(state.ducks[0].out).toBe(true);
    const toFarSide = (RETURN_ANGLE - state.ducks[0].angle) / DUCK_SPEED;
    step(state, toFarSide + 0.01);
    expect(state.ducks[0].out).toBe(false);
  });

  it('ends the round once the last cast is back up', () => {
    const state = createState();
    state.casts = 1;
    cast(state);
    step(state, DROP_TIME);
    expect(state.phase).toBe('playing');
    step(state, RAISE_TIME);
    expect(state.phase).toBe('over');
  });

  it('cannot cast after the round is over', () => {
    const state = createState();
    state.phase = 'over';
    expect(cast(state)).toBe(false);
  });
});
