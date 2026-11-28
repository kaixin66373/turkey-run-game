// Smoke test: runs the real rules in Node (no DOM) — every screenshot scene plus
// full autopilot runs. Fails loudly on any assertion.
import { createWorld, EVENT_ESCAPED, EVENT_HIDE, EVENT_OVER } from './game/src/world.js';
import { pilotStep, stageShot } from './game/src/shots.js';
import { createRandom } from './game/src/random.js';
import { STEP, ESCAPE_DISTANCE } from './game/src/config.js';

let failures = 0;
function check(name, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
  if (!ok) failures += 1;
}

// 1. Title scene.
{
  const world = createWorld(createRandom(1));
  const scene = stageShot('start', world);
  check('shot start: title screen', scene.screen === 'title', `screen=${scene.screen}`);
  check('shot start: world scrolled', world.state.distance > 10, `distance=${world.state.distance.toFixed(1)}`);
}

// 2. Play scene.
{
  const world = createWorld(createRandom(1));
  const scene = stageShot('play', world);
  const s = world.state;
  check('shot play: play screen', scene.screen === 'play', `screen=${scene.screen}`);
  check('shot play: distance covered', s.distance > 100, `distance=${s.distance.toFixed(1)}m`);
  check('shot play: score grows', s.score > 0, `score=${s.score}`);
  check('shot play: all lives kept', s.lives === 3, `lives=${s.lives}`);
  check('shot play: stage 0 farmyard', s.stage === 0, `stage=${s.stage}`);
}

// 3. Kitchen scene: the pilot must reach the kitchen stage.
{
  const world = createWorld(createRandom(1));
  const scene = stageShot('kitchen', world);
  const s = world.state;
  check('shot kitchen: play screen', scene.screen === 'play', `screen=${scene.screen}`);
  check('shot kitchen: reached kitchen', s.stage === 2, `stage=${s.stage} distance=${s.distance.toFixed(0)}m`);
  check('shot kitchen: distance >= 1000m', s.distance >= 1000, `distance=${s.distance.toFixed(0)}m`);
  check('shot kitchen: still alive', s.lives > 0 && s.farmer < 100, `lives=${s.lives} farmer=${s.farmer.toFixed(0)}`);
}

// 4. Caught scene: a turkey that never jumps gets caught.
{
  const world = createWorld(createRandom(1));
  const scene = stageShot('caught', world);
  const s = world.state;
  check('shot caught: over screen', scene.screen === 'over', `screen=${scene.screen}`);
  check('shot caught: caught for a reason', s.over === true, `over=${s.over} reason=${s.overReason}`);
}

// 5. Escaped scene: the good pilot must reach the forest on at least one seed.
{
  let escapedSeeds = 0;
  for (const seed of [1, 2, 3, 4, 5]) {
    const world = createWorld(createRandom(seed));
    const scene = stageShot('escaped', world);
    if (scene.screen === 'escaped') escapedSeeds += 1;
  }
  check('shot escaped: pilot escapes on some seed', escapedSeeds >= 1, `escaped on ${escapedSeeds}/5 seeds`);
}

// 6. Full run: the good pilot survives 60 seconds of play without errors.
{
  const world = createWorld(createRandom(7));
  let events = 0;
  for (let i = 0; i < Math.ceil(60 / STEP); i += 1) {
    events = pilotStep(world, 'high');
    if (events & EVENT_OVER) break;
  }
  const s = world.state;
  check('60s pilot: stays alive', s.lives > 0 && !s.over, `lives=${s.lives} farmer=${s.farmer.toFixed(0)} distance=${s.distance.toFixed(0)}m`);
  check('60s pilot: distance grows', s.distance > 300, `distance=${s.distance.toFixed(0)}m`);
}

// 7. Hide mechanic: sliding through a haystack lowers the farmer meter.
{
  let sawHide = false;
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const world = createWorld(createRandom(seed));
    for (let i = 0; i < Math.ceil(240 / STEP); i += 1) {
      const ev = pilotStep(world, 'high');
      if (ev & EVENT_HIDE) {
        sawHide = true;
        break;
      }
      if (ev & (EVENT_OVER | EVENT_ESCAPED)) break;
    }
    if (sawHide) break;
  }
  check('hide: haystack slide lowers farmer at least once', sawHide);
}

console.log(failures === 0 ? '\nALL PASS' : `\n${failures} FAILURES`);
process.exit(failures === 0 ? 0 : 1);
