# Ring Toss

Land rings on the necks of the bottles at the back of the booth before you run
out.

## How to play

- Move the mouse to aim: the red cross shows where the ring will land.
- Your hand sways from side to side, so the cross drifts. Click to toss a ring
  when it is over a bottle neck.
- You have 8 rings. The round ends when the last ring has landed.
- Click again on the game over screen to play another round.

## Scoring

A ring scores when its centre lands within 10 px of a bottle neck. The bottles
stand in three rows, and the ones further back score more:

| Row    | Points |
| ------ | ------ |
| Back   | 30     |
| Middle | 20     |
| Front  | 10     |

A bottle can take more than one ring, and each ring on it scores. Your final
score is saved to the carnival's score board when the round ends.

## Files

- `game.ts`: the game logic (`createState`, `toss`, `step`, `sway`, `bottleAt`)
  and the `ringToss` entry, the default export the midway finds.
- `game.test.ts`: tests for the game logic.
