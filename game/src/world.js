// The game's rules and state, with no drawing and no browser in it: the turkey, the
// farmer's chase meter, the scrolling farm-barn-kitchen world, spawning, collisions,
// score, lives and stages. step() advances one fixed step and returns what happened
// as bit flags, so the caller can react (sound, announcements) without the world
// knowing about screens or sound. Nothing here allocates after createWorld returns.
import {
  ESCAPE_DISTANCE, FARMER, FIELD, LIVES, PLAYER, PX_PER_METRE, SCORE, SPAWN,
  SPEED, STAGES,
} from './config.js';

export const KIND_OBSTACLE = 0;
export const KIND_CORN = 1;
export const KIND_HAYSTACK = 2;

export const EVENT_HIT = 1;
export const EVENT_CORN = 2;
export const EVENT_OVER = 4;
export const EVENT_NEAR_MISS = 8;
export const EVENT_STAGE = 16;
export const EVENT_SPOTTED = 32;
export const EVENT_HIDE = 64;
export const EVENT_ESCAPED = 128;
export const EVENT_MUD = 256;

/** Obstacle shapes: width/height, whether to jump it or slide under it, and the stages it appears in. */
const SHAPES = {
  fence: { w: 70, h: 92, move: 'jump' },
  bale: { w: 92, h: 72, move: 'jump' },
  pumpkin: { w: 56, h: 48, move: 'jump' },
  fox: { w: 96, h: 58, move: 'jump', chase: 60 },
  mud: { w: 140, h: 20, move: 'jump', mud: true },
  crate: { w: 82, h: 82, move: 'jump' },
  barrel: { w: 72, h: 76, move: 'jump', roll: true },
  fork: { w: 46, h: 104, move: 'jump' },
  lantern: { w: 60, h: 150, move: 'slide', low: true },
  pots: { w: 110, h: 150, move: 'slide', low: true },
  oven: { w: 110, h: 96, move: 'jump' },
  table: { w: 110, h: 88, move: 'jump' },
  knife: { w: 34, h: 120, move: 'dodge' },
  haystack: { w: 130, h: 104, move: 'hide' },
};

function overlaps(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

export function stageOf(distance) {
  for (let i = STAGES.length - 1; i >= 0; i -= 1) {
    if (distance >= STAGES[i].from) return i;
  }
  return 0;
}

export function createWorld(random) {
  const player = {
    x: PLAYER.startX, y: FIELD.groundY, vy: 0, grounded: true,
    sliding: false, slideTimer: 0, invulnerable: 0,
    coyote: 0, jumpBuffer: 0, runPhase: 0, slowTimer: 0,
  };
  const obstacles = [];
  const corns = [];
  const particles = [];
  for (let i = 0; i < 48; i += 1) obstacles.push({ active: false });
  for (let i = 0; i < 36; i += 1) corns.push({ active: false });
  for (let i = 0; i < 120; i += 1) particles.push({ active: false });

  const state = {
    player, obstacles, corns, particles,
    score: 0, cornCount: 0, nearMiss: 0, lives: LIVES,
    distance: 0, speed: SPEED.base, farmer: FARMER.start, farmerFreeze: 0,
    stage: 0, stagesCleared: 0, elapsed: 0, spawnTimer: 1.0, cornTimer: 1.6,
    dustTimer: 0, over: false, escaped: false, overReason: '',
    spotted: false, shake: 0, flash: 0, banner: '', bannerTimer: 0,
  };

  function reset() {
    player.x = PLAYER.startX;
    player.y = FIELD.groundY;
    player.vy = 0;
    player.grounded = true;
    player.sliding = false;
    player.slideTimer = 0;
    player.invulnerable = 0;
    player.coyote = 0;
    player.jumpBuffer = 0;
    player.runPhase = 0;
    player.slowTimer = 0;
    for (const o of obstacles) o.active = false;
    for (const c of corns) c.active = false;
    for (const p of particles) p.active = false;
    state.score = 0;
    state.cornCount = 0;
    state.nearMiss = 0;
    state.lives = LIVES;
    state.distance = 0;
    state.speed = SPEED.base;
    state.farmer = FARMER.start;
    state.farmerFreeze = 0;
    state.stage = 0;
    state.stagesCleared = 0;
    state.elapsed = 0;
    state.spawnTimer = 1.0;
    state.cornTimer = 1.6;
    state.dustTimer = 0;
    state.over = false;
    state.escaped = false;
    state.overReason = '';
    state.spotted = false;
    state.shake = 0;
    state.flash = 0;
    state.banner = '';
    state.bannerTimer = 0;
  }

  function free(list) {
    for (let i = 0; i < list.length; i += 1) if (!list[i].active) return list[i];
    return null;
  }

  function spawnParticle(x, y, vx, vy, life, kind) {
    const p = free(particles);
    if (!p) return;
    p.active = true;
    p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.life = life; p.maxLife = life; p.kind = kind;
  }

  function burst(x, y, kind, n) {
    for (let i = 0; i < n; i += 1) {
      spawnParticle(x, y, (random() - 0.5) * 360, -random() * 320 - 40, 0.5 + random() * 0.5, kind);
    }
  }

  function speedNow() {
    return Math.min(SPEED.max, SPEED.base + state.distance * SPEED.perMetre);
  }

  function spawnObstacle() {
    const stage = STAGES[state.stage];
    const kind = stage.kinds[Math.floor(random() * stage.kinds.length)];
    const shape = SHAPES[kind];
    const o = free(obstacles);
    if (!o) return;
    o.active = true;
    o.kind = kind;
    o.w = shape.w;
    o.h = shape.h;
    o.move = shape.move;
    o.low = Boolean(shape.low);
    o.mud = Boolean(shape.mud);
    o.chase = shape.chase || 0;
    o.roll = Boolean(shape.roll);
    o.x = FIELD.width + 60;
    o.y = FIELD.groundY;
    o.telegraph = kind === 'knife' ? 0.55 : 0;
    o.falling = false;
    o.vy = 0;
    o.passed = false;
    o.counted = false;
    o.rot = 0;
    if (kind === 'knife') {
      // The knife waits above the turkey's current spot, telegraphs, then drops.
      o.x = player.x + player.width / 2 - o.w / 2 + (random() - 0.5) * 90;
      o.y = -o.h;
    }
  }

  function spawnCornArc() {
    const baseX = FIELD.width + 80;
    const arc = random() < 0.5;
    for (let i = 0; i < 3; i += 1) {
      const c = free(corns);
      if (!c) return;
      c.active = true;
      c.x = baseX + i * 64;
      c.y = arc ? FIELD.groundY - 150 - Math.sin((i / 2) * Math.PI) * 60 : FIELD.groundY - 30;
      c.bob = random() * Math.PI * 2;
      c.taken = false;
    }
  }

  function playerBox() {
    const h = player.sliding ? PLAYER.slideHeight : PLAYER.height;
    return { x: player.x, y: player.y - h, w: PLAYER.width, h };
  }

  function obstacleBox(o) {
    if (o.low) {
      // Hangs from above: only a standing turkey's head is in the way.
      return { x: o.x, y: FIELD.groundY - o.h, w: o.w, h: o.h - 58 };
    }
    return { x: o.x, y: FIELD.groundY - o.h, w: o.w, h: o.h };
  }

  function recomputeScore() {
    state.score = Math.floor(state.distance) + state.cornCount * SCORE.corn
      + state.nearMiss * SCORE.nearMiss + state.stagesCleared * SCORE.stageBonus;
  }

  /**
   * One fixed step. `direction` is -1/0/1, `jump` and `slideHeld` come from input.
   * With `harmless` set (the title screen's backdrop) the world scrolls but nothing
   * touches the player and nothing scores.
   */
  function step(dt, direction, jump, slideHeld, harmless) {
    let events = 0;
    state.elapsed += dt;
    state.speed = speedNow();
    const scroll = state.speed * dt;
    state.distance += scroll / PX_PER_METRE;

    // Stage progression.
    const stage = stageOf(state.distance);
    if (stage !== state.stage) {
      state.stage = stage;
      state.stagesCleared += 1;
      state.banner = STAGES[stage].name;
      state.bannerTimer = 2.2;
      recomputeScore();
      events |= EVENT_STAGE;
    }
    if (state.bannerTimer > 0) state.bannerTimer -= dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 3);
    if (state.flash > 0) state.flash = Math.max(0, state.flash - dt * 2.5);

    // Farmer pressure: creeps closer, frozen briefly after a good hide.
    if (state.farmerFreeze > 0) state.farmerFreeze -= dt;
    else if (!harmless && !state.over) {
      state.farmer = Math.min(100, state.farmer + FARMER.creepPerSecond * dt);
    }
    if (!state.spotted && state.farmer >= FARMER.spottedAt) {
      state.spotted = true;
      events |= EVENT_SPOTTED;
    } else if (state.spotted && state.farmer < FARMER.spottedAt - 10) {
      state.spotted = false;
    }

    // --- Player movement ---
    const slow = player.slowTimer > 0 ? 0.55 : 1;
    if (player.slowTimer > 0) player.slowTimer -= dt;
    player.x = Math.min(
      PLAYER.xMax,
      Math.max(PLAYER.xMin, player.x + direction * PLAYER.runSpeed * slow * dt),
    );
    if (jump) player.jumpBuffer = PLAYER.jumpBuffer;
    else if (player.jumpBuffer > 0) player.jumpBuffer -= dt;
    if (player.grounded) player.coyote = PLAYER.coyote;
    else if (player.coyote > 0) player.coyote -= dt;

    if (player.jumpBuffer > 0 && (player.grounded || player.coyote > 0) && !player.sliding) {
      player.vy = PLAYER.jumpVelocity;
      player.grounded = false;
      player.coyote = 0;
      player.jumpBuffer = 0;
      burst(player.x + 20, FIELD.groundY, 'dust', 4);
    }
    if (!player.grounded) {
      player.vy += PLAYER.gravity * dt;
      player.y += player.vy * dt;
      if (player.y >= FIELD.groundY) {
        player.y = FIELD.groundY;
        player.vy = 0;
        player.grounded = true;
        burst(player.x + 20, FIELD.groundY, 'dust', 3);
      }
    }
    // Holding slide re-triggers the slide, so a held key keeps the turkey low
    // for as long as it is held (it still cannot jump while sliding).
    if (slideHeld && player.grounded) {
      player.sliding = true;
      player.slideTimer = PLAYER.slideTime;
    }
    if (player.sliding) {
      player.slideTimer -= dt;
      if (player.slideTimer <= 0 || !slideHeld) player.sliding = false;
    }
    if (player.invulnerable > 0) player.invulnerable -= dt;
    player.runPhase += dt * (player.grounded ? state.speed / 40 : 2);

    // Running dust.
    state.dustTimer -= dt;
    if (state.dustTimer <= 0 && player.grounded) {
      spawnParticle(player.x + 8, FIELD.groundY - 4, -60 - random() * 40, -20 - random() * 30, 0.4, 'dust');
      state.dustTimer = 0.14;
    }

    // --- Spawning ---
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnObstacle();
      const gap = SPAWN.minGapPx + random() * 260;
      const interval = Math.max(
        SPAWN.intervalEnd,
        SPAWN.intervalStart - state.distance * SPAWN.intervalPerMetre,
      );
      state.spawnTimer = Math.max(gap / state.speed, interval * (0.9 + random() * 0.4));
    }
    state.cornTimer -= dt;
    if (state.cornTimer <= 0) {
      spawnCornArc();
      state.cornTimer = 2.2 + random() * 1.6;
    }

    // --- Obstacles ---
    const pb = playerBox();
    for (const o of obstacles) {
      if (!o.active) continue;
      if (o.kind === 'knife') {
        if (o.telegraph > 0) {
          o.telegraph -= dt;
          if (o.telegraph <= 0) o.falling = true;
        } else if (o.falling) {
          o.vy += 5200 * dt;
          o.y += o.vy * dt;
          if (o.y >= FIELD.groundY - o.h) {
            o.y = FIELD.groundY - o.h;
            o.falling = false;
            o.stuck = 0.8;
          }
        } else if (o.stuck !== undefined && o.stuck > 0) {
          o.stuck -= dt;
          if (o.stuck <= 0) o.active = false;
        }
      } else {
        o.x -= (state.speed + o.chase) * dt;
        if (o.roll) o.rot += dt * 6;
        if (o.x + o.w < -80) {
          o.active = false;
          continue;
        }
      }
      if (harmless || state.over) continue;

      // Near miss: a jump obstacle slips past while the turkey is just above it.
      if (!o.passed && o.x + o.w < player.x) {
        o.passed = true;
        if (o.move === 'jump' && player.y < FIELD.groundY && player.y > FIELD.groundY - o.h - 30) {
          state.nearMiss += 1;
          state.farmer = Math.max(0, state.farmer + FARMER.onNearMiss);
          recomputeScore();
          events |= EVENT_NEAR_MISS;
        }
      }

      const ob = o.kind === 'knife'
        ? { x: o.x, y: o.y, w: o.w, h: o.h }
        : obstacleBox(o);
      if (!overlaps(pb.x, pb.y, pb.w, pb.h, ob.x, ob.y, ob.w, ob.h)) continue;

      if (o.kind === 'haystack') {
        if (player.sliding && !o.counted) {
          o.counted = true;
          o.active = false;
          state.farmer = Math.max(0, state.farmer + FARMER.onHide);
          state.farmerFreeze = FARMER.hideFreeze;
          state.score += 25;
          events |= EVENT_HIDE;
          burst(player.x + 30, FIELD.groundY - 30, 'hay', 10);
        }
        continue;
      }
      if (o.mud) {
        if (!o.counted) {
          o.counted = true;
          player.slowTimer = 0.6;
          state.farmer = Math.min(100, state.farmer + 6);
          events |= EVENT_MUD;
        }
        continue;
      }
      if (player.invulnerable > 0) continue;
      // Hit!
      o.active = false;
      state.lives -= 1;
      state.farmer = Math.min(100, state.farmer + FARMER.onHit);
      player.invulnerable = PLAYER.invulnerable;
      state.shake = 1;
      state.flash = 1;
      burst(player.x + 32, player.y - 40, 'feather', 12);
      events |= EVENT_HIT;
      if (state.lives <= 0 || state.farmer >= 100) {
        state.over = true;
        state.overReason = state.farmer >= 100 ? 'farmer' : 'lives';
        events |= EVENT_OVER;
        break;
      }
    }

    // --- Corn ---
    for (const c of corns) {
      if (!c.active) continue;
      c.x -= state.speed * dt;
      c.bob += dt * 6;
      if (c.x < -40) {
        c.active = false;
        continue;
      }
      if (harmless || state.over) continue;
      if (overlaps(pb.x, pb.y, pb.w, pb.h, c.x - 14, c.y - 14, 28, 28)) {
        c.active = false;
        state.cornCount += 1;
        state.farmer = Math.max(0, state.farmer + FARMER.onCorn);
        recomputeScore();
        events |= EVENT_CORN;
        burst(c.x, c.y, 'spark', 5);
      }
    }

    // --- Particles ---
    for (const p of particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += (p.kind === 'feather' ? 300 : 500) * dt;
      if (p.y > FIELD.groundY) {
        p.y = FIELD.groundY;
        p.vy = 0;
      }
    }

    // --- Win / lose checks ---
    if (!state.over && !state.escaped && state.distance >= ESCAPE_DISTANCE) {
      state.escaped = true;
      events |= EVENT_ESCAPED;
    }
    if (!state.over && state.farmer >= 100) {
      state.over = true;
      state.overReason = 'farmer';
      events |= EVENT_OVER;
    }
    if (!harmless) recomputeScore();
    return events;
  }

  reset();
  return { state, reset, step };
}
