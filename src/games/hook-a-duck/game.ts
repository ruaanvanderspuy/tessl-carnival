import { canvasFont, recordScore, theme, type CarnivalGame } from '../../carnival';

const { width: WIDTH, height: HEIGHT } = theme.canvas;

export const CASTS = 10;
/** The stream is an oval loop; ducks ride round its middle line. */
export const STREAM = { x: WIDTH / 2, y: 250, rx: 300, ry: 130, width: 70 } as const;
/** Radians per second. Positive goes clockwise on screen. */
export const DUCK_SPEED = 0.6;
export const DUCK_RADIUS = 22;
export const DUCK_VALUES = [5, 5, 5, 10, 10, 10, 25, 50];
/** The hook hangs over the front of the stream and drops to the water there. */
export const HOOK = { x: STREAM.x, top: 300, water: STREAM.y + STREAM.ry } as const;
export const CATCH_RADIUS = 24;
/** Seconds to lower the hook to the water, and to raise it again. */
export const DROP_TIME = 0.35;
export const RAISE_TIME = 0.5;
const CATCH_SHOW_TIME = 1.2;
/** A caught duck goes back in when its place passes the far side of the loop. */
export const RETURN_ANGLE = (Math.PI * 3) / 2;

export interface Duck {
  /** Position round the loop, in radians. */
  angle: number;
  /** The number on its base: what it scores. */
  value: number;
  /** Out of the stream: on the hook, or waiting to go back in. */
  out: boolean;
}

export interface Hook {
  /** 0 is up at the rod, 1 is down at the water. */
  depth: number;
  motion: 'up' | 'lowering' | 'raising';
  caught: Duck | null;
}

export interface Catch {
  value: number;
  age: number;
}

export interface HookADuckState {
  ducks: Duck[];
  hook: Hook;
  catches: Catch[];
  casts: number;
  score: number;
  phase: 'playing' | 'over';
}

/** `random` returns numbers in [0, 1), like Math.random; it shuffles the numbers. */
export function createState(random: () => number = Math.random): HookADuckState {
  const values = [...DUCK_VALUES];
  for (let i = values.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [values[i], values[j]] = [values[j], values[i]];
  }
  const spacing = (Math.PI * 2) / values.length;
  return {
    ducks: values.map((value, i) => ({ angle: spacing * i, value, out: false })),
    hook: { depth: 0, motion: 'up', caught: null },
    catches: [],
    casts: CASTS,
    score: 0,
    phase: 'playing',
  };
}

export function duckPosition(duck: Duck): { x: number; y: number } {
  return {
    x: STREAM.x + STREAM.rx * Math.cos(duck.angle),
    y: STREAM.y + STREAM.ry * Math.sin(duck.angle),
  };
}

/** The duck under the hook when it reaches the water, if any. */
export function duckUnderHook(ducks: readonly Duck[]): Duck | undefined {
  return ducks.find((duck) => {
    if (duck.out) return false;
    const { x, y } = duckPosition(duck);
    return Math.hypot(x - HOOK.x, y - HOOK.water) <= CATCH_RADIUS;
  });
}

/** Lowers the hook, using one cast. Returns false if nothing happened. */
export function cast(state: HookADuckState): boolean {
  if (state.phase !== 'playing' || state.casts === 0 || state.hook.motion !== 'up') return false;
  state.hook.motion = 'lowering';
  state.casts -= 1;
  return true;
}

/** Advances the game by `dt` seconds. */
export function step(state: HookADuckState, dt: number): void {
  const { hook } = state;
  for (const duck of state.ducks) {
    const before = duck.angle;
    duck.angle = (duck.angle + DUCK_SPEED * dt) % (Math.PI * 2);
    if (duck.out && duck !== hook.caught && before < RETURN_ANGLE && duck.angle >= RETURN_ANGLE) {
      duck.out = false;
    }
  }

  if (hook.motion === 'lowering') {
    hook.depth = Math.min(hook.depth + dt / DROP_TIME, 1);
    if (hook.depth === 1) {
      const duck = duckUnderHook(state.ducks);
      if (duck) {
        duck.out = true;
        hook.caught = duck;
      }
      hook.motion = 'raising';
    }
  } else if (hook.motion === 'raising') {
    hook.depth = Math.max(hook.depth - dt / RAISE_TIME, 0);
    if (hook.depth === 0) {
      hook.motion = 'up';
      if (hook.caught) {
        state.score += hook.caught.value;
        state.catches.push({ value: hook.caught.value, age: 0 });
        hook.caught = null;
      }
    }
  }

  for (const caught of state.catches) caught.age += dt;
  state.catches = state.catches.filter((c) => c.age < CATCH_SHOW_TIME);

  if (state.casts === 0 && hook.motion === 'up') state.phase = 'over';
}

function drawDuck(ctx: CanvasRenderingContext2D, x: number, y: number, facing: 1 | -1) {
  const { colors } = theme;
  ctx.fillStyle = colors.accent;
  ctx.beginPath();
  ctx.ellipse(x, y, DUCK_RADIUS, DUCK_RADIUS * 0.6, 0, 0, Math.PI * 2);
  ctx.fill();
  const headX = x + facing * DUCK_RADIUS * 0.6;
  const headY = y - DUCK_RADIUS * 0.7;
  ctx.beginPath();
  ctx.arc(headX, headY, DUCK_RADIUS * 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = colors.stripeA;
  ctx.beginPath();
  ctx.moveTo(headX + facing * DUCK_RADIUS * 0.35, headY - 3);
  ctx.lineTo(headX + facing * DUCK_RADIUS * 0.8, headY + 1);
  ctx.lineTo(headX + facing * DUCK_RADIUS * 0.35, headY + 5);
  ctx.fill();
  ctx.fillStyle = colors.background;
  ctx.beginPath();
  ctx.arc(headX + facing * 3, headY - 3, 2, 0, Math.PI * 2);
  ctx.fill();
}

function draw(ctx: CanvasRenderingContext2D, state: HookADuckState) {
  const { colors } = theme;

  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Booth awning.
  const stripe = WIDTH / 16;
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 === 0 ? colors.stripeA : colors.stripeB;
    ctx.fillRect(i * stripe, 0, stripe, 40);
  }

  // The stream: a ring of water round a wooden island.
  const half = STREAM.width / 2;
  ctx.fillStyle = colors.wood;
  ctx.beginPath();
  ctx.ellipse(STREAM.x, STREAM.y, STREAM.rx + half + 8, STREAM.ry + half + 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = colors.water;
  ctx.beginPath();
  ctx.ellipse(STREAM.x, STREAM.y, STREAM.rx + half, STREAM.ry + half, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = colors.surface;
  ctx.beginPath();
  ctx.ellipse(STREAM.x, STREAM.y, STREAM.rx - half, STREAM.ry - half, 0, 0, Math.PI * 2);
  ctx.fill();

  // Ducks further back are drawn first.
  const ducks = state.ducks
    .filter((d) => !d.out)
    .sort((a, b) => duckPosition(a).y - duckPosition(b).y);
  for (const duck of ducks) {
    const { x, y } = duckPosition(duck);
    drawDuck(ctx, x, y, Math.sin(duck.angle) > 0 ? -1 : 1);
  }

  // The rod, its line and the hook.
  const hookY = HOOK.top + state.hook.depth * (HOOK.water - HOOK.top);
  ctx.strokeStyle = colors.wood;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(WIDTH - 60, HEIGHT - 10);
  ctx.lineTo(HOOK.x, HOOK.top - 40);
  ctx.stroke();
  ctx.strokeStyle = colors.muted;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(HOOK.x, HOOK.top - 40);
  ctx.lineTo(HOOK.x, hookY);
  ctx.stroke();
  ctx.strokeStyle = colors.text;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(HOOK.x - 6, hookY, 6, 0, Math.PI);
  ctx.stroke();
  if (state.hook.caught) drawDuck(ctx, HOOK.x, hookY + DUCK_RADIUS, 1);

  // The number on the base of each duck just caught.
  ctx.textAlign = 'center';
  ctx.font = canvasFont('title', 'bold');
  for (const caught of state.catches) {
    ctx.globalAlpha = 1 - caught.age / CATCH_SHOW_TIME;
    ctx.fillStyle = colors.accent;
    ctx.fillText(`+${caught.value}`, HOOK.x, HOOK.top - 60 - caught.age * 40);
  }
  ctx.globalAlpha = 1;

  ctx.fillStyle = colors.text;
  ctx.font = canvasFont('body', 'bold');
  ctx.textAlign = 'left';
  ctx.fillText(`Score ${state.score}`, 16, HEIGHT - 20);
  ctx.textAlign = 'right';
  ctx.fillText(`Casts ${state.casts}/${CASTS}`, WIDTH - 16, 70);

  if (state.phase === 'over') {
    ctx.fillStyle = colors.background;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = colors.accent;
    ctx.font = canvasFont('title', 'bold');
    ctx.fillText(`Out of casts! You scored ${state.score}`, WIDTH / 2, HEIGHT / 2);
    ctx.fillStyle = colors.text;
    ctx.font = canvasFont('body');
    ctx.fillText('Click to play again', WIDTH / 2, HEIGHT / 2 + 40);
  }
}

export const hookADuck: CarnivalGame = {
  id: 'hook-a-duck',
  name: 'Hook a Duck',
  description: 'Lower the hook as a duck floats past. The number on its base is what it scores.',

  start(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    let state = createState();
    let scoreRecorded = false;

    const onDown = () => {
      if (state.phase === 'over') {
        state = createState();
        scoreRecorded = false;
      } else {
        cast(state);
      }
    };
    canvas.addEventListener('pointerdown', onDown);

    let frame = 0;
    let last = performance.now();
    const loop = (time: number) => {
      // Cap the step so a background tab doesn't teleport everything.
      const dt = Math.min((time - last) / 1000, 0.05);
      last = time;
      step(state, dt);
      if (state.phase === 'over' && !scoreRecorded) {
        recordScore(hookADuck.id, state.score);
        scoreRecorded = true;
      }
      draw(ctx, state);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      canvas.removeEventListener('pointerdown', onDown);
    };
  },
};

export default hookADuck;
