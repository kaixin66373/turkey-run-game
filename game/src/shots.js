// The screenshot scenes behind ?shot=start|play|kitchen|caught|escaped. Each one plays
// the real rules forward from a fresh world for a fixed time or distance, steered by a
// simple autopilot (jump what must be jumped, slide under what hangs low, step aside
// from a falling knife, chase corn when it is safe), so the frame is what a real game
// looks like and the same seed always gives the same frame.
import { ESCAPE_DISTANCE, FIELD, PLAYER, STEP } from './config.js';
import { EVENT_ESCAPED, EVENT_OVER } from './world.js';
import { SCREEN_ESCAPED, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 22;
const KITCHEN_DISTANCE = 1000;
const LIMIT_SECONDS = 600;

/** The autopilot's decision for one step (exported for debugging and tests). */
export function autopilot(state, skill) {
  const p = state.player;
  // NB: the player object carries no width; the hitbox width is PLAYER.width.
  const px = p.x + PLAYER.width / 2;
  const slideAt = skill === 'high' ? 220 : 170;
  let jump = false;
  let slide = false;
  let dir = 0;

  let target = null;
  for (const o of state.obstacles) {
    if (!o.active) continue;
    // An obstacle still counts while any of it overlaps the turkey's box, whose
    // left edge is p.x — measuring from the centre drops it 32px too early.
    if (o.x + o.w < p.x - 10) continue;
    if (!target || o.x < target.x) target = o;
  }
  let closeThreat = false;
  if (target) {
    const gap = target.x - px;
    // Time-to-reach assuming the turkey stands still: moving sideways changes
    // the closing speed, so the pilot plants its feet (dir = 0) while an
    // obstacle is close, which keeps this timing honest.
    const ttr = (gap - PLAYER.width / 2) / state.speed;
    if (ttr < 0.6) {
      dir = 0;
      closeThreat = true;
    }
    if (target.kind === 'knife') {
      if (target.telegraph > 0 && Math.abs(target.x + target.w / 2 - px) < (skill === 'high' ? 150 : 110)) {
        dir = target.x + target.w / 2 > px ? -1 : 1;
      }
    } else if (target.move === 'jump') {
      // Time the jump by time-to-reach, not distance: the turkey's feet clear a
      // tall obstacle only mid-jump, so jump ~0.15 s before the obstacle arrives.
      const window = skill === 'high' ? 0.18 : 0.15;
      if (p.grounded && ttr < window && ttr > -0.1) jump = true;
    } else if (target.move === 'slide' || target.move === 'hide') {
      // Keep sliding until the whole obstacle has passed the turkey's back.
      if (gap < slideAt && gap + target.w > -40) slide = true;
    }
  }
  // Chase the nearest corn ahead when nothing urgent is coming.
  if (!jump && !slide && !closeThreat) {
    let corn = null;
    for (const c of state.corns) {
      if (!c.active) continue;
      if (c.x < px - 20) continue;
      if (!corn || c.x < corn.x) corn = c;
    }
    if (corn && px < 420) {
      const dx = corn.x - px;
      if (dx > 30) dir = 1;
      else if (dx < -30) dir = -1;
    } else if (px > 290) {
      dir = -1; // drift back to the home spot instead of crowding the right edge
    } else if (px < 190) {
      dir = 1;
    }
  }
  return { dir, jump, slide };
}

/** Run one autopilot step (exported for the Node smoke test). */
export function pilotStep(world, skill = 'high') {
  const a = autopilot(world.state, skill);
  return world.step(STEP, a.dir, a.jump, a.slide, false);
}

/** Run the world forward with the autopilot until `done(state)` or the time cap. */
function runWithPilot(world, skill, done, capSeconds) {
  let events = 0;
  const steps = Math.ceil(capSeconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    events = pilotStep(world, skill);
    if (events & (EVENT_OVER | EVENT_ESCAPED)) break;
    if (done(world.state)) break;
  }
  return events;
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the best
 * score to show. Any unknown name is the title scene.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    runWithPilot(world, 'normal', (s) => s.elapsed >= PLAY_SECONDS, PLAY_SECONDS + 5);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'kitchen') {
    runWithPilot(world, 'high', (s) => s.distance >= KITCHEN_DISTANCE, LIMIT_SECONDS);
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'caught') {
    // A hurried player who never jumps or slides: the farmer catches them.
    let events = 0;
    for (let i = 0; i < LIMIT_SECONDS / STEP; i += 1) {
      events = world.step(STEP, 0, false, false, false);
      if (events & EVENT_OVER) break;
    }
    return { screen: SCREEN_OVER, best: world.state.score };
  }
  if (name === 'escaped') {
    runWithPilot(world, 'high', (s) => s.distance >= ESCAPE_DISTANCE, LIMIT_SECONDS);
    if (world.state.escaped) return { screen: SCREEN_ESCAPED, best: world.state.score };
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  // Title: the attract mode scrolls behind the menu.
  for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, 0, false, false, true);
  return { screen: SCREEN_TITLE, best: 0 };
}
