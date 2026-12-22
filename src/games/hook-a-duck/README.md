# Hook a Duck

Rubber ducks float round a stream in a loop. Hook one as it passes the rod.

## How to play

- Click to lower the hook into the front of the stream. If a duck is under the
  hook when it reaches the water, you catch it.
- Time it: the hook takes a moment to drop, so click just before a duck arrives.
- You have 10 casts. The round ends when the last cast is back up.
- Click again on the game over screen to play another round.

## Scoring

Each duck has a number on its base, and catching it scores that number. The
eight ducks carry 5, 5, 5, 10, 10, 10, 25 and 50, shuffled each round, and you
see a duck's number when you lift it out. A cast that misses scores nothing.

A caught duck goes back into the stream when its place in the loop reaches the
far side.

Your final score is saved to the carnival's score board when the round ends.

## Files

- `game.ts`: the game logic (`createState`, `cast`, `step`, `duckUnderHook`) and
  the `hookADuck` entry, the default export the midway finds.
- `game.test.ts`: tests for the game logic.
