// Entry point. Everything in EMBERLINE is painted on one 1280x720 canvas; the page only supplies
// the frame. Query hooks keep screenshots and probes reproducible:
//   ?seed=1            route seed (same seed -> same gates, clouds, river bends)
//   ?shot=cover|title|cruise|landing|result   jump to a staged frame and freeze it
import { createGame } from './src/game.js';

const canvas = document.getElementById('stage');

// The logical space is always 1280x720; CSS letterboxes it to the viewport.
canvas.width = 1280;
canvas.height = 720;

const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isFinite(seedParam) ? seedParam : 1;

const game = createGame(canvas, { seed });
// Read-only hooks for the smoke tests and the screenshot harness.
window.__EMBERLINE__ = game;
window.__flightState = () => game.debug.state();
game.start();

const shot = params.get('shot');
if (shot) {
  window.setTimeout(() => {
    try {
      game.debug.stage(shot);
    } catch (err) {
      console.warn(`unknown ?shot=${shot}: ${err.message}`);
    }
  }, 0);
}
