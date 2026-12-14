import { canvasFont, recordScore, theme, type CarnivalGame } from '../../carnival';

const { width: WIDTH, height: HEIGHT } = theme.canvas;

export const ROUND_SECONDS = 30;
export const POINTS_PER_MOLE = 10;
export const HOLE_RADIUS = 50;
/** Seconds between pops, at the start and at the end of a round. */
export const POP_INTERVAL = { start: 1, end: 0.35 } as const;
/** Seconds a mole stays up, at the start and at the end of a round. */
export const UP_TIME = { start: 1.3, end: 0.6 } as const;
const COLUMNS = [200, 400, 600];
const ROWS = [150, 270, 390];
const BONK_SECONDS = 0.3;

export interface Hole {
  x: number;
  y: number;
  /** Seconds the mole stays up for; 0 when it's down. */
  upFor: number;
  /** Seconds since this hole's mole was whacked, or -1. */
  bonk: number;
}

export interface WhackAMoleState {
  holes: Hole[];
  elapsed: number;
  untilNextPop: number;
  score: number;
  phase: 'playing' | 'over';
}

export function createState(): WhackAMoleState {
  const holes = ROWS.flatMap((y) => COLUMNS.map((x) => ({ x, y, upFor: 0, bonk: -1 })));
  return { holes, elapsed: 0, untilNextPop: 0.5, score: 0, phase: 'playing' };
}

function rampAt(elapsed: number, range: { start: number; end: number }): number {
  const progress = Math.min(Math.max(elapsed / ROUND_SECONDS, 0), 1);
  return range.start + (range.end - range.start) * progress;
}

/** Seconds until the next mole pops up, shrinking as the round goes on. */
export function popInterval(elapsed: number): number {
  return rampAt(elapsed, POP_INTERVAL);
}

/** Seconds a mole stays up, shrinking as the round goes on. */
export function upTime(elapsed: number): number {
  return rampAt(elapsed, UP_TIME);
}

export function timeLeft(state: WhackAMoleState): number {
  return Math.max(ROUND_SECONDS - state.elapsed, 0);
}

export function isOnMole(hole: Hole, x: number, y: number): boolean {
  return hole.upFor > 0 && Math.hypot(x - hole.x, y - hole.y) <= HOLE_RADIUS;
}

/** Whacks the mole at the click, if one is up there. Returns true on a hit. */
export function whack(state: WhackAMoleState, x: number, y: number): boolean {
  if (state.phase !== 'playing') return false;
  const hole = state.holes.find((h) => isOnMole(h, x, y));
  if (!hole) return false;
  hole.upFor = 0;
  hole.bonk = 0;
  state.score += POINTS_PER_MOLE;
  return true;
}

/**
 * Advances the game by `dt` seconds. `random` returns a number in [0, 1) and
 * picks which empty hole the next mole pops up from.
 */
export function step(state: WhackAMoleState, dt: number, random: () => number = Math.random) {
  if (state.phase !== 'playing') return;
  state.elapsed += dt;

  for (const hole of state.holes) {
    if (hole.upFor > 0) hole.upFor = Math.max(hole.upFor - dt, 0);
    if (hole.bonk >= 0) {
      hole.bonk += dt;
      if (hole.bonk >= BONK_SECONDS) hole.bonk = -1;
    }
  }

  if (state.elapsed >= ROUND_SECONDS) {
    state.phase = 'over';
    for (const hole of state.holes) hole.upFor = 0;
    return;
  }

  state.untilNextPop -= dt;
  while (state.untilNextPop <= 0) {
    const empty = state.holes.filter((h) => h.upFor === 0 && h.bonk < 0);
    if (empty.length > 0) {
      const hole = empty[Math.floor(random() * empty.length)];
      hole.upFor = upTime(state.elapsed);
    }
    state.untilNextPop += popInterval(state.elapsed);
  }
}

function draw(ctx: CanvasRenderingContext2D, state: WhackAMoleState) {
  const { colors } = theme;

  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Booth awning.
  const stripe = WIDTH / 16;
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 === 0 ? colors.stripeA : colors.stripeB;
    ctx.fillRect(i * stripe, 0, stripe, 40);
  }

  for (const hole of state.holes) {
    // Mound and hole.
    ctx.fillStyle = colors.wood;
    ctx.beginPath();
    ctx.ellipse(hole.x, hole.y + 18, HOLE_RADIUS + 12, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = colors.surface;
    ctx.beginPath();
    ctx.ellipse(hole.x, hole.y + 14, HOLE_RADIUS, 16, 0, 0, Math.PI * 2);
    ctx.fill();

    if (hole.upFor > 0) {
      ctx.fillStyle = colors.muted;
      ctx.beginPath();
      ctx.arc(hole.x, hole.y, 34, Math.PI, 0);
      ctx.lineTo(hole.x + 34, hole.y + 14);
      ctx.lineTo(hole.x - 34, hole.y + 14);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = colors.background;
      ctx.beginPath();
      ctx.arc(hole.x - 12, hole.y - 10, 4, 0, Math.PI * 2);
      ctx.arc(hole.x + 12, hole.y - 10, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = colors.stripeA;
      ctx.beginPath();
      ctx.arc(hole.x, hole.y, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    if (hole.bonk >= 0) {
      ctx.strokeStyle = colors.accent;
      ctx.lineWidth = 3;
      ctx.globalAlpha = 1 - hole.bonk / BONK_SECONDS;
      ctx.beginPath();
      ctx.arc(hole.x, hole.y, 20 + hole.bonk * 120, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  ctx.fillStyle = colors.text;
  ctx.font = canvasFont('body', 'bold');
  ctx.textAlign = 'left';
  ctx.fillText(`Score ${state.score}`, 16, HEIGHT - 20);
  ctx.textAlign = 'right';
  ctx.fillText(`Time ${Math.ceil(timeLeft(state))}s`, WIDTH - 16, HEIGHT - 20);

  if (state.phase === 'over') {
    ctx.fillStyle = colors.background;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = colors.accent;
    ctx.font = canvasFont('title', 'bold');
    ctx.fillText(`Time's up! You scored ${state.score}`, WIDTH / 2, HEIGHT / 2);
    ctx.fillStyle = colors.text;
    ctx.font = canvasFont('body');
    ctx.fillText('Click to play again', WIDTH / 2, HEIGHT / 2 + 40);
  }
}

export const whackAMole: CarnivalGame = {
  id: 'whack-a-mole',
  name: 'Whack-a-Mole',
  description:
    'Whack the moles before they duck back down. They get quicker as the clock runs out.',

  start(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    let state = createState();
    let scoreRecorded = false;

    const onDown = (event: PointerEvent) => {
      if (state.phase === 'over') {
        state = createState();
        scoreRecorded = false;
        return;
      }
      const rect = canvas.getBoundingClientRect();
      whack(
        state,
        ((event.clientX - rect.left) / rect.width) * WIDTH,
        ((event.clientY - rect.top) / rect.height) * HEIGHT,
      );
    };
    canvas.addEventListener('pointerdown', onDown);

    let frame = 0;
    let last = performance.now();
    const loop = (time: number) => {
      // Cap the step so a background tab doesn't skip the round.
      const dt = Math.min((time - last) / 1000, 0.05);
      last = time;
      step(state, dt);
      if (state.phase === 'over' && !scoreRecorded) {
        recordScore(whackAMole.id, state.score);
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

export default whackAMole;
