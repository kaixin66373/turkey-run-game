// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Every character and prop is drawn from flat canvas shapes — no image files.
import { FIELD, FONT, LIVES, PALETTE, PX_PER_METRE, STAGES } from './config.js';
import { KIND_CORN, KIND_HAYSTACK } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_ESCAPED = 'escaped';

const LIFE_SIZE = 22;
const BTN = { w: 300, h: 64 };

/** Menu buttons in logical coordinates, for click hit-testing in main.js. */
export function menuButtons(screen) {
  const cx = FIELD.width / 2;
  if (screen === SCREEN_TITLE) {
    return [{ id: 'start', x: cx - BTN.w / 2, y: 520, w: BTN.w, h: BTN.h }];
  }
  if (screen === SCREEN_OVER || screen === SCREEN_ESCAPED) {
    return [{ id: 'restart', x: cx - BTN.w / 2, y: 540, w: BTN.w, h: BTN.h }];
  }
  return [];
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    scale = Math.min(w / FIELD.width, h / FIELD.height) * dpr;
    offsetX = (canvas.width - FIELD.width * scale) / 2;
    offsetY = (canvas.height - FIELD.height * scale) / 2;
  }
  window.addEventListener('resize', resize);
  resize();

  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    return {
      x: ((clientX - rect.left) * dpr - offsetX) / scale,
      y: ((clientY - rect.top) * dpr - offsetY) / scale,
    };
  }

  function text(str, x, y, size, color, align = 'center', weight = 'bold') {
    ctx.fillStyle = color;
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }

  function outlineText(str, x, y, size, color, outline) {
    ctx.font = `bold ${size}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = Math.max(4, size / 8);
    ctx.strokeStyle = outline;
    ctx.strokeText(str, x, y);
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  // ---------- backgrounds ----------
  function drawSky(t) {
    const g = ctx.createLinearGradient(0, 0, 0, FIELD.groundY);
    g.addColorStop(0, PALETTE.skyTop);
    g.addColorStop(0.6, PALETTE.skyMid);
    g.addColorStop(1, PALETTE.skyLow);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD.width, FIELD.groundY);
    // Sun.
    ctx.fillStyle = PALETTE.sun;
    ellipse(ctx, 1080, 110, 52, 52);
    ctx.fillStyle = 'rgba(255, 243, 196, 0.35)';
    ellipse(ctx, 1080, 110, 78, 78);
    // Clouds drift slowly.
    ctx.fillStyle = PALETTE.cloud;
    for (let i = 0; i < 4; i += 1) {
      const cx = ((i * 340 + t * 12) % 1500) - 110;
      const cy = 70 + i * 42;
      ellipse(ctx, cx, cy, 52, 20);
      ellipse(ctx, cx + 38, cy + 6, 40, 16);
      ellipse(ctx, cx - 40, cy + 8, 34, 14);
    }
  }

  function drawHills(scroll) {
    ctx.fillStyle = PALETTE.hillFar;
    ctx.beginPath();
    ctx.moveTo(0, FIELD.groundY);
    for (let x = 0; x <= FIELD.width; x += 80) {
      ctx.lineTo(x, FIELD.groundY - 90 - Math.sin((x + scroll * 0.3) / 260) * 46);
    }
    ctx.lineTo(FIELD.width, FIELD.groundY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.hillNear;
    ctx.beginPath();
    ctx.moveTo(0, FIELD.groundY);
    for (let x = 0; x <= FIELD.width; x += 80) {
      ctx.lineTo(x, FIELD.groundY - 34 - Math.sin((x + scroll * 0.6) / 200 + 2) * 26);
    }
    ctx.lineTo(FIELD.width, FIELD.groundY);
    ctx.closePath();
    ctx.fill();
  }

  function drawFarmhouse(scroll) {
    const x = 980 - ((scroll * 0.5) % 1600);
    ctx.save();
    ctx.translate(x, FIELD.groundY - 150);
    ctx.fillStyle = PALETTE.barnRed;
    ctx.fillRect(0, 40, 170, 110);
    ctx.fillStyle = PALETTE.barnDark;
    ctx.beginPath();
    ctx.moveTo(-14, 44);
    ctx.lineTo(85, -18);
    ctx.lineTo(184, 44);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff8e6';
    ctx.fillRect(28, 74, 34, 34);
    ctx.fillRect(108, 74, 34, 34);
    ctx.fillStyle = PALETTE.barnDark;
    ctx.fillRect(70, 84, 30, 66);
    ctx.restore();
  }

  function drawBarnWall() {
    ctx.fillStyle = '#8a5a2b';
    ctx.fillRect(0, 0, FIELD.width, FIELD.groundY);
    ctx.fillStyle = '#6b3d22';
    for (let x = 0; x < FIELD.width; x += 90) ctx.fillRect(x, 0, 8, FIELD.groundY);
    for (let y = 120; y < FIELD.groundY; y += 180) ctx.fillRect(0, y, FIELD.width, 10);
    // Hay bales stacked against the wall.
    ctx.fillStyle = '#e8c33c';
    for (let i = 0; i < 6; i += 1) {
      ellipse(ctx, 90 + i * 210, 96, 62, 34);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(0, 0, FIELD.width, 26);
  }

  function drawKitchenWall(t) {
    ctx.fillStyle = PALETTE.kitchenWall;
    ctx.fillRect(0, 0, FIELD.width, FIELD.groundY);
    ctx.fillStyle = PALETTE.kitchenTile;
    for (let y = 300; y < FIELD.groundY; y += 64) ctx.fillRect(0, y, FIELD.width, 6);
    for (let x = 0; x < FIELD.width; x += 96) ctx.fillRect(x, 300, 6, FIELD.groundY - 300);
    // Window with the outside world.
    ctx.fillStyle = '#7ec8e8';
    rr(ctx, 60, 60, 260, 190, 12);
    ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ellipse(ctx, 250, 110, 30, 30);
    ctx.fillStyle = '#7fae4c';
    ctx.fillRect(60, 200, 260, 50);
    ctx.strokeStyle = '#5a4632';
    ctx.lineWidth = 10;
    rr(ctx, 60, 60, 260, 190, 12);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(190, 60);
    ctx.lineTo(190, 250);
    ctx.moveTo(60, 155);
    ctx.lineTo(320, 155);
    ctx.stroke();
    // Hanging pans.
    for (let i = 0; i < 4; i += 1) {
      const px = 480 + i * 170;
      ctx.strokeStyle = '#3a3a42';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.lineTo(px, 70);
      ctx.stroke();
      ctx.fillStyle = '#3a3a42';
      ellipse(ctx, px, 96 + Math.sin(t * 2 + i) * 3, 34, 30);
      ctx.fillStyle = '#6b6b76';
      ellipse(ctx, px, 92 + Math.sin(t * 2 + i) * 3, 22, 16);
    }
  }

  function drawGround(stage, scroll) {
    if (stage === 2) {
      ctx.fillStyle = '#7a5230';
      ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
      ctx.fillStyle = '#5d3d22';
      for (let x = -((scroll) % 120); x < FIELD.width; x += 120) ctx.fillRect(x, FIELD.groundY, 4, FIELD.height - FIELD.groundY);
      ctx.fillStyle = '#8a5a2b';
      ctx.fillRect(0, FIELD.groundY, FIELD.width, 8);
      return;
    }
    ctx.fillStyle = PALETTE.ground;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    ctx.fillStyle = PALETTE.groundTop;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, 14);
    ctx.fillStyle = PALETTE.grass;
    for (let x = -((scroll) % 90); x < FIELD.width; x += 90) {
      ctx.beginPath();
      ctx.moveTo(x, FIELD.groundY);
      ctx.lineTo(x + 8, FIELD.groundY - 16);
      ctx.lineTo(x + 16, FIELD.groundY);
      ctx.closePath();
      ctx.fill();
    }
  }

  // ---------- characters ----------
  function drawTurkey(x, feetY, phase, sliding, blink) {
    ctx.save();
    ctx.translate(x, feetY);
    if (blink) ctx.globalAlpha = 0.35 + 0.35 * Math.sin(phase * 30);
    if (sliding) {
      // Low, flat, tail streaming behind.
      ctx.fillStyle = PALETTE.turkeyBody;
      ellipse(ctx, 0, -20, 44, 18);
      ctx.fillStyle = PALETTE.tail[1];
      for (let i = 0; i < 3; i += 1) {
        ctx.save();
        ctx.translate(-40 - i * 8, -18);
        ctx.rotate(-0.5 + i * 0.25);
        ellipse(ctx, 0, 0, 22, 8);
        ctx.restore();
      }
      ctx.fillStyle = PALETTE.head;
      ellipse(ctx, 38, -26, 13, 12);
      ctx.fillStyle = PALETTE.beak;
      ctx.beginPath();
      ctx.moveTo(48, -28);
      ctx.lineTo(62, -24);
      ctx.lineTo(48, -20);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#222';
      ellipse(ctx, 40, -30, 2.5, 2.5);
      ctx.restore();
      return;
    }
    const legSwing = Math.sin(phase) * 14;
    // Tail fan.
    for (let i = 0; i < 5; i += 1) {
      ctx.save();
      ctx.translate(-26, -46);
      ctx.rotate(-0.9 + i * 0.45);
      ctx.fillStyle = PALETTE.tail[i];
      ellipse(ctx, 0, -26, 13, 30);
      ctx.fillStyle = 'rgba(255,248,230,0.85)';
      ellipse(ctx, 0, -40, 5, 9);
      ctx.restore();
    }
    // Legs.
    ctx.strokeStyle = PALETTE.beak;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-6, -26);
    ctx.lineTo(-6 + legSwing, 0);
    ctx.moveTo(10, -26);
    ctx.lineTo(10 - legSwing, 0);
    ctx.stroke();
    // Body.
    ctx.fillStyle = PALETTE.turkeyBody;
    ellipse(ctx, 0, -40, 34, 28);
    ctx.fillStyle = PALETTE.turkeyDark;
    ellipse(ctx, -6, -34, 22, 16);
    // Wing.
    ctx.fillStyle = PALETTE.turkeyDark;
    ctx.save();
    ctx.translate(-2, -40);
    ctx.rotate(-0.35 + Math.sin(phase * 0.5) * 0.12);
    ellipse(ctx, 0, 0, 20, 11);
    ctx.restore();
    // Head + beak + wattle.
    ctx.fillStyle = PALETTE.head;
    ellipse(ctx, 30, -66, 14, 13);
    ctx.fillStyle = PALETTE.beak;
    ctx.beginPath();
    ctx.moveTo(40, -70);
    ctx.lineTo(56, -64);
    ctx.lineTo(40, -58);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.wattle;
    ellipse(ctx, 38, -54, 5, 9);
    ctx.fillStyle = '#222';
    ellipse(ctx, 33, -70, 2.8, 2.8);
    ctx.restore();
  }

  function drawFarmer(x, feetY, phase, angry) {
    ctx.save();
    ctx.translate(x, feetY);
    const swing = Math.sin(phase) * 16;
    // Legs.
    ctx.strokeStyle = PALETTE.farmerPants;
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4, -52);
    ctx.lineTo(-4 + swing, 0);
    ctx.moveTo(8, -52);
    ctx.lineTo(8 - swing, 0);
    ctx.stroke();
    // Body: blue shirt + overalls.
    ctx.fillStyle = PALETTE.farmerShirt;
    rr(ctx, -18, -104, 44, 56, 10);
    ctx.fill();
    ctx.fillStyle = PALETTE.farmerPants;
    ctx.fillRect(-14, -72, 36, 24);
    // Arm + pitchfork.
    ctx.strokeStyle = PALETTE.farmerSkin;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(20, -96);
    ctx.lineTo(38, -70);
    ctx.stroke();
    ctx.strokeStyle = '#8a6a3b';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(38, -128);
    ctx.lineTo(46, -58);
    ctx.stroke();
    ctx.strokeStyle = '#d7dde6';
    ctx.lineWidth = 3;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(38 + i * 7, -128);
      ctx.lineTo(38 + i * 7, -146);
      ctx.stroke();
    }
    // Head + hat.
    ctx.fillStyle = PALETTE.farmerSkin;
    ellipse(ctx, 6, -118, 15, 14);
    ctx.fillStyle = PALETTE.farmerHat;
    ellipse(ctx, 6, -128, 22, 7);
    ctx.fillRect(-12, -146, 36, 14);
    ctx.fillStyle = '#222';
    ellipse(ctx, 10, -120, 2.5, 2.5);
    if (angry) {
      ctx.strokeStyle = '#222';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(4, -128);
      ctx.lineTo(14, -124);
      ctx.stroke();
    }
    ctx.restore();
  }

  // ---------- obstacles ----------
  function drawObstacle(o, t) {
    const x = o.x;
    const gy = FIELD.groundY;
    ctx.save();
    if (o.kind === 'fence') {
      ctx.fillStyle = '#8a6a3b';
      ctx.fillRect(x, gy - 92, 12, 92);
      ctx.fillRect(x + 58, gy - 92, 12, 92);
      ctx.fillRect(x - 6, gy - 84, 82, 12);
      ctx.fillRect(x - 6, gy - 48, 82, 12);
    } else if (o.kind === 'bale') {
      ctx.fillStyle = '#e8c33c';
      ellipse(ctx, x + 46, gy - 36, 46, 36);
      ctx.strokeStyle = '#b8932a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x + 46, gy - 36, 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x + 46, gy - 36, 12, 0, Math.PI * 2);
      ctx.stroke();
    } else if (o.kind === 'pumpkin') {
      ctx.fillStyle = '#e8702a';
      ellipse(ctx, x + 28, gy - 24, 28, 24);
      ctx.strokeStyle = '#c65a1e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(x + 28, gy - 24, 14, 24, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#7fae4c';
      ctx.fillRect(x + 24, gy - 56, 8, 12);
    } else if (o.kind === 'fox') {
      ctx.fillStyle = '#d2691e';
      ellipse(ctx, x + 48, gy - 28, 46, 24);
      ellipse(ctx, x + 84, gy - 40, 16, 14);
      ctx.beginPath();
      ctx.moveTo(94, gy - 52);
      ctx.lineTo(100, gy - 70);
      ctx.lineTo(106, gy - 52);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f2e3c9';
      ellipse(ctx, x + 88, gy - 30, 10, 8);
      ctx.fillStyle = '#222';
      ellipse(ctx, x + 92, gy - 44, 2.5, 2.5);
      ctx.fillStyle = '#d2691e';
      ctx.save();
      ctx.translate(x + 4, gy - 30);
      ctx.rotate(0.5 + Math.sin(t * 8) * 0.15);
      ellipse(ctx, 0, 0, 30, 10);
      ctx.restore();
    } else if (o.kind === 'mud') {
      ctx.fillStyle = '#6b4a26';
      ellipse(ctx, x + 70, gy - 6, 70, 12);
      ctx.fillStyle = '#8a6a3b';
      ellipse(ctx, x + 46, gy - 8, 24, 6);
      ellipse(ctx, x + 96, gy - 8, 18, 5);
    } else if (o.kind === 'crate') {
      ctx.fillStyle = '#b5773a';
      ctx.fillRect(x, gy - 82, 82, 82);
      ctx.strokeStyle = '#8a5a2b';
      ctx.lineWidth = 5;
      ctx.strokeRect(x + 3, gy - 79, 76, 76);
      ctx.beginPath();
      ctx.moveTo(x, gy - 82);
      ctx.lineTo(x + 82, gy);
      ctx.moveTo(x + 82, gy - 82);
      ctx.lineTo(x, gy);
      ctx.stroke();
    } else if (o.kind === 'barrel') {
      ctx.save();
      ctx.translate(x + 36, gy - 38);
      ctx.rotate(o.rot || 0);
      ctx.fillStyle = '#8a5a2b';
      rr(ctx, -36, -38, 72, 76, 12);
      ctx.fill();
      ctx.fillStyle = '#3a3a42';
      ctx.fillRect(-36, -24, 72, 6);
      ctx.fillRect(-36, 16, 72, 6);
      ctx.restore();
    } else if (o.kind === 'fork') {
      ctx.strokeStyle = '#8a6a3b';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(x + 23, gy);
      ctx.lineTo(x + 23, gy - 104);
      ctx.stroke();
      ctx.strokeStyle = '#d7dde6';
      ctx.lineWidth = 4;
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        ctx.moveTo(x + 23 + i * 12, gy - 104);
        ctx.lineTo(x + 23 + i * 12, gy - 78);
        ctx.stroke();
      }
    } else if (o.kind === 'lantern') {
      ctx.strokeStyle = '#5a4632';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x + 30, 0);
      ctx.lineTo(x + 30, gy - 150);
      ctx.stroke();
      ctx.fillStyle = '#f2a93b';
      rr(ctx, x + 8, gy - 150, 44, 92, 10);
      ctx.fill();
      ctx.fillStyle = '#fff3c4';
      ellipse(ctx, x + 30, gy - 104, 14, 20);
      ctx.fillStyle = '#3a3a42';
      ctx.fillRect(x + 8, gy - 150, 44, 10);
    } else if (o.kind === 'pots') {
      ctx.strokeStyle = '#5a4632';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x + 55, 0);
      ctx.lineTo(x + 55, gy - 150);
      ctx.stroke();
      ctx.fillStyle = '#3a3a42';
      for (let i = 0; i < 3; i += 1) {
        ellipse(ctx, x + 20 + i * 36, gy - 118 + (i % 2) * 26, 26, 20);
      }
      ctx.fillStyle = '#6b6b76';
      for (let i = 0; i < 3; i += 1) {
        ellipse(ctx, x + 20 + i * 36, gy - 124 + (i % 2) * 26, 16, 10);
      }
    } else if (o.kind === 'oven') {
      ctx.fillStyle = PALETTE.oven;
      rr(ctx, x, gy - 112, 124, 112, 8);
      ctx.fill();
      ctx.fillStyle = '#1d1d22';
      rr(ctx, x + 14, gy - 88, 96, 66, 6);
      ctx.fill();
      ctx.fillStyle = PALETTE.ovenFire;
      for (let i = 0; i < 3; i += 1) {
        const fx = x + 30 + i * 32;
        const fh = 26 + Math.sin(t * 9 + i * 2) * 8;
        ctx.beginPath();
        ctx.moveTo(fx - 12, gy - 112);
        ctx.quadraticCurveTo(fx, gy - 112 - fh, fx + 12, gy - 112);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#f2c94c';
      ctx.fillRect(x + 52, gy - 106, 20, 8);
    } else if (o.kind === 'table') {
      ctx.fillStyle = '#7e2a1e';
      ctx.fillRect(x, gy - 92, 132, 14);
      ctx.fillStyle = '#5a4632';
      ctx.fillRect(x + 8, gy - 78, 10, 78);
      ctx.fillRect(x + 114, gy - 78, 10, 78);
      ctx.fillStyle = '#fff8e6';
      ellipse(ctx, x + 40, gy - 100, 16, 6);
      ellipse(ctx, x + 92, gy - 100, 16, 6);
      ctx.fillStyle = '#e8702a';
      ellipse(ctx, x + 66, gy - 104, 12, 10);
    } else if (o.kind === 'knife') {
      if (o.telegraph > 0) {
        ctx.fillStyle = 'rgba(229, 56, 42, 0.25)';
        ctx.fillRect(x - 8, 0, o.w + 16, FIELD.groundY);
        ctx.strokeStyle = '#e5382a';
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 8]);
        ctx.strokeRect(x - 8, 0, o.w + 16, FIELD.groundY);
        ctx.setLineDash([]);
        text('!', x + o.w / 2, 120, 64, '#e5382a');
      } else {
        ctx.save();
        ctx.translate(x + o.w / 2, o.y + o.h / 2);
        ctx.fillStyle = PALETTE.knifeBlade;
        ctx.beginPath();
        ctx.moveTo(-14, -60);
        ctx.lineTo(14, -60);
        ctx.lineTo(14, 20);
        ctx.lineTo(0, 60);
        ctx.lineTo(-14, 20);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = PALETTE.knifeHandle;
        rr(ctx, -11, -96, 22, 40, 8);
        ctx.fill();
        ctx.restore();
      }
    } else if (o.kind === 'haystack') {
      ctx.fillStyle = '#e8c33c';
      ctx.beginPath();
      ctx.moveTo(x, gy);
      ctx.quadraticCurveTo(x + 65, gy - 130, x + 130, gy);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#b8932a';
      ctx.lineWidth = 3;
      for (let i = 0; i < 5; i += 1) {
        ctx.beginPath();
        ctx.moveTo(x + 20 + i * 22, gy - 20 - i * 14);
        ctx.lineTo(x + 30 + i * 22, gy - 60 - i * 8);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawCorn(c, t) {
    const bobY = Math.sin(c.bob) * 5;
    ctx.save();
    ctx.translate(c.x, c.y + bobY);
    ctx.fillStyle = PALETTE.cornHusk;
    ctx.beginPath();
    ctx.moveTo(-12, 8);
    ctx.lineTo(-20, 22);
    ctx.lineTo(-4, 16);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(12, 8);
    ctx.lineTo(20, 22);
    ctx.lineTo(4, 16);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.corn;
    ellipse(ctx, 0, 0, 11, 17);
    ctx.strokeStyle = '#d9a92e';
    ctx.lineWidth = 2;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(i * 6, -14);
      ctx.lineTo(i * 6, 14);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      if (!p.active) continue;
      const a = Math.max(0, p.life / p.maxLife);
      if (p.kind === 'feather') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.life * 6);
        ctx.globalAlpha = a;
        ctx.fillStyle = PALETTE.tail[1];
        ellipse(ctx, 0, 0, 10, 5);
        ctx.restore();
      } else if (p.kind === 'hay') {
        ctx.save();
        ctx.globalAlpha = a;
        ctx.strokeStyle = '#e8c33c';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + 12, p.y - 8);
        ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'spark') {
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = PALETTE.gold;
        ellipse(ctx, p.x, p.y, 4, 4);
        ctx.restore();
      } else {
        ctx.save();
        ctx.globalAlpha = a * 0.5;
        ctx.fillStyle = '#d9c9a8';
        ellipse(ctx, p.x, p.y, 7, 5);
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawFarmerChase(state, t) {
    const p = state.player;
    const fx = p.x - 340 + state.farmer * 3.4;
    if (fx < -140) return;
    drawFarmer(fx, FIELD.groundY, t * 10, state.farmer >= FARMER_SPOTTED);
  }
  const FARMER_SPOTTED = 70;

  function drawHUD(state, best) {
    const stage = STAGES[state.stage];
    ctx.fillStyle = PALETTE.panel;
    rr(ctx, 16, 14, FIELD.width - 32, 56, 12);
    ctx.fill();
    text(`SCORE ${state.score}`, 40, 43, 26, PALETTE.text, 'left');
    text(`${stage.name}  ·  ${Math.floor(state.distance)}m`, FIELD.width / 2, 43, 24, PALETTE.gold);
    // Lives as hearts.
    for (let i = 0; i < LIVES; i += 1) {
      const hx = FIELD.width - 40 - i * 34;
      ctx.fillStyle = i < state.lives ? '#e5534b' : 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.arc(hx - 6, 38, 8, 0, Math.PI * 2);
      ctx.arc(hx + 6, 38, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(hx - 13, 40);
      ctx.lineTo(hx, 54);
      ctx.lineTo(hx + 13, 40);
      ctx.closePath();
      ctx.fill();
    }
    // Corn count.
    ctx.fillStyle = PALETTE.corn;
    ellipse(ctx, FIELD.width - 190, 43, 10, 14);
    text(`x ${state.cornCount}`, FIELD.width - 172, 43, 22, PALETTE.text, 'left');
    // Farmer chase bar.
    const bw = 260;
    const bx = 40;
    const by = 82;
    ctx.fillStyle = 'rgba(58,36,16,0.7)';
    rr(ctx, bx - 6, by - 6, bw + 12, 30, 8);
    ctx.fill();
    ctx.fillStyle = '#3a2410';
    rr(ctx, bx, by, bw, 18, 9);
    ctx.fill();
    const fw = Math.max(0, Math.min(1, state.farmer / 100)) * bw;
    ctx.fillStyle = state.farmer >= 70 ? PALETTE.danger : '#e8702a';
    if (fw > 0) {
      rr(ctx, bx, by, fw, 18, 9);
      ctx.fill();
    }
    text('FARMER', bx + bw + 12, by + 10, 18, PALETTE.text, 'left');
    if (state.farmer >= 70) {
      const blink = Math.sin(state.elapsed * 10) > 0;
      if (blink) outlineText('SPOTTED!', FIELD.width / 2, 130, 40, '#ff5a3c', '#3a2410');
    }
    if (best > 0) text(`BEST ${best}`, FIELD.width - 40, 100, 18, 'rgba(255,248,230,0.75)', 'right');
    // Stage banner.
    if (state.bannerTimer > 0) {
      ctx.globalAlpha = Math.min(1, state.bannerTimer);
      outlineText(`— ${state.banner} —`, FIELD.width / 2, 210, 52, PALETTE.gold, '#3a2410');
      ctx.globalAlpha = 1;
    }
  }

  function drawButton(b, label) {
    ctx.fillStyle = '#e8702a';
    rr(ctx, b.x, b.y, b.w, b.h, 14);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    rr(ctx, b.x, b.y + b.h - 10, b.w, 10, 8);
    ctx.fill();
    text(label, b.x + b.w / 2, b.y + b.h / 2 + 1, 30, '#fff8e6');
  }

  function drawTitle(state, best) {
    drawSky(state.elapsed);
    drawHills(state.distance * PX_PER_METRE);
    drawFarmhouse(state.distance * PX_PER_METRE);
    drawGround(0, state.distance * PX_PER_METRE);
    drawTurkey(240, FIELD.groundY, state.elapsed * 10, false, false);
    drawFarmer(90, FIELD.groundY, state.elapsed * 10, true);
    ctx.fillStyle = 'rgba(58, 36, 16, 0.35)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    outlineText('GOBBLE RUN', FIELD.width / 2, 150, 96, '#f2c94c', '#3a2410');
    outlineText("A Turkey's Great Escape", FIELD.width / 2, 220, 34, '#fff8e6', '#3a2410');
    text('Thanksgiving is coming. The farmer is coming faster.', FIELD.width / 2, 280, 24, '#fff8e6');
    text('Run the farmyard, the barn and the kitchen — reach the forest and live!', FIELD.width / 2, 312, 24, '#fff8e6');
    text('SPACE / ↑  jump      ↓  slide under      ← →  shuffle      P  pause      M  mute', FIELD.width / 2, 380, 22, '#ffe9b8');
    text('Eat corn for points · slide through haystacks to hide · don\'t let the farmer catch you', FIELD.width / 2, 414, 22, '#ffe9b8');
    text('Jump the fences, dodge the oven and the falling carving knives!', FIELD.width / 2, 448, 22, '#ffe9b8');
    drawButton(menuButtons(SCREEN_TITLE)[0], '▶  START RUN');
    if (best > 0) text(`BEST SCORE ${best}`, FIELD.width / 2, 610, 22, PALETTE.gold);
    text('An original game — no turkeys were harmed in the making.', FIELD.width / 2, 668, 16, 'rgba(255,248,230,0.6)');
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(30, 18, 8, 0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    outlineText('PAUSED', FIELD.width / 2, 300, 72, '#fff8e6', '#3a2410');
    text('Press P or Space to keep running', FIELD.width / 2, 380, 24, '#fff8e6');
  }

  function drawOver(state, best, escaped) {
    if (escaped) {
      const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
      g.addColorStop(0, '#2e6b34');
      g.addColorStop(1, '#123f1e');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      ctx.fillStyle = '#1d4a24';
      for (let i = 0; i < 8; i += 1) {
        const tx = 60 + i * 160;
        ctx.beginPath();
        ctx.moveTo(tx, FIELD.groundY);
        ctx.lineTo(tx + 60, 260 + (i % 3) * 40);
        ctx.lineTo(tx + 120, FIELD.groundY);
        ctx.closePath();
        ctx.fill();
      }
      drawGround(0, 0);
      drawTurkey(640, FIELD.groundY, 0, false, false);
      outlineText('ESCAPED!', FIELD.width / 2, 150, 88, '#f2c94c', '#123f1e');
      text('You made it to the forest. No Thanksgiving dinner for you!', FIELD.width / 2, 220, 26, '#fff8e6');
    } else {
      ctx.fillStyle = '#2a1a12';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      drawKitchenWall(0);
      drawGround(2, 0);
      // The oven looms, the farmer holds the turkey's tail.
      ctx.fillStyle = PALETTE.oven;
      rr(ctx, 880, FIELD.groundY - 260, 260, 260, 12);
      ctx.fill();
      ctx.fillStyle = PALETTE.ovenFire;
      for (let i = 0; i < 4; i += 1) {
        ctx.beginPath();
        ctx.moveTo(900 + i * 56, FIELD.groundY - 260);
        ctx.quadraticCurveTo(928 + i * 56, FIELD.groundY - 320, 956 + i * 56, FIELD.groundY - 260);
        ctx.closePath();
        ctx.fill();
      }
      drawFarmer(300, FIELD.groundY, 0, true);
      drawTurkey(430, FIELD.groundY, 0, false, false);
      outlineText('CAUGHT!', FIELD.width / 2, 150, 88, '#ff5a3c', '#2a1a12');
      text(
        state.overReason === 'farmer'
          ? 'The farmer caught up with you...'
          : 'Three strikes — the farmer caught up with you...',
        FIELD.width / 2, 220, 26, '#fff8e6',
      );
      text('Thanksgiving dinner is served. Better luck next run!', FIELD.width / 2, 256, 24, '#ffe9b8');
    }
    text(`SCORE ${state.score}    ·    DISTANCE ${Math.floor(state.distance)}m    ·    CORN x${state.cornCount}`, FIELD.width / 2, 470, 28, '#fff8e6');
    if (state.score >= best && state.score > 0) text('★ NEW BEST! ★', FIELD.width / 2, 508, 26, PALETTE.gold);
    else if (best > 0) text(`BEST ${best}`, FIELD.width / 2, 508, 24, 'rgba(255,248,230,0.75)');
    drawButton(menuButtons(SCREEN_OVER)[0], '↻  RUN AGAIN');
    text('Press Space or click the button to restart', FIELD.width / 2, 640, 20, 'rgba(255,248,230,0.7)');
  }

  function draw(state, screen, best) {
    ctx.save();
    ctx.fillStyle = '#20140a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);
    // Screen shake on hits.
    if (state.shake > 0) {
      const s = state.shake * 10;
      ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
    }
    const scroll = state.distance * PX_PER_METRE;
    const t = state.elapsed;

    if (screen === SCREEN_TITLE) {
      drawTitle(state, best);
    } else if (screen === SCREEN_OVER) {
      drawOver(state, best, false);
    } else if (screen === SCREEN_ESCAPED) {
      drawOver(state, best, true);
    } else {
      // Play / paused: the running world.
      if (state.stage === 0) {
        drawSky(t);
        drawHills(scroll);
        drawFarmhouse(scroll);
      } else if (state.stage === 1) {
        drawBarnWall();
      } else {
        drawKitchenWall(t);
      }
      drawGround(state.stage, scroll);
      for (const o of state.obstacles) if (o.active) drawObstacle(o, t);
      for (const c of state.corns) if (c.active) drawCorn(c, t);
      const p = state.player;
      const blink = p.invulnerable > 0 && Math.floor(t * 12) % 2 === 0;
      drawTurkey(p.x, p.y, p.runPhase, p.sliding, blink);
      drawFarmerChase(state, t);
      drawParticles(state);
      drawHUD(state, best);
      if (screen === SCREEN_PAUSED) drawPaused();
    }
    // Red flash on a hit.
    if (state.flash > 0) {
      ctx.fillStyle = `rgba(229, 56, 42, ${state.flash * 0.28})`;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    }
    ctx.restore();
  }

  return { draw, toLogical };
}
