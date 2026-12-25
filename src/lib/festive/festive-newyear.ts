import styles from '../../styles/festive-newyear.css?url';
import { color, footerNote, portraitHalo, randomColor, resolveColor, sparks, svg, type Ctx, type Season } from './festive-core';

export { styles };

/** The year being rung in. Late December looks ahead, early January is already there. */
const incomingYear = (d: Date) => (d.getMonth() === 11 ? d.getFullYear() + 1 : d.getFullYear());

/* ---------- Header streamers ---------- */
const rand = (min: number, max: number) => min + Math.random() * (max - min);

/** A curly ribbon hanging from (x, y). The curl tightens and narrows toward the tip. */
function ribbon(x: number, y: number, turns: number) {
  const dir = Math.random() < .5 ? 1 : -1;
  let d = `M ${x.toFixed(1)} ${y.toFixed(1)}`;
  for (let k = 0; k < turns; k++) {
    const t = k / turns;
    const amp = 7 * (1 - t) + 1.5;
    const step = 7 - t * 3;
    d += ` q ${((k % 2 ? -dir : dir) * amp).toFixed(1)} ${(step / 2).toFixed(1)} 0 ${step.toFixed(1)}`;
  }
  return d;
}

function streamers(ctx: Ctx) {
  const header = document.querySelector<HTMLElement>('.gh-site-header');
  if (!header) return;
  const host = document.createElement('div');
  host.className = 'ny-streamers';
  host.setAttribute('aria-hidden', 'true');
  header.append(host);

  /* Where along the edge confetti can sit, so falling pieces start from the garland. */
  let perches: { x: number; y: number; swag: number }[] = [];

  const draw = () => {
    host.replaceChildren();
    perches = [];
    const width = header.clientWidth;
    const s = svg('svg', { width, height: 90 });
    const back = svg('g', {});
    const front = svg('g', {});
    s.append(back, front);

    /* Two draped swags, offset by half a span like crepe paper hung by hand. */
    const spans = Math.max(3, Math.round(width / 170));
    const span = width / spans;
    for (const [layer, offset, depth, cls] of [
      [back, span / 2, [11, 16], 'ny-swag is-back'],
      [front, 0, [20, 28], 'ny-swag']
    ] as const) {
      for (let i = -1; i < spans + 1; i++) {
        const x0 = i * span + offset;
        const x1 = x0 + span;
        if (x1 < 0 || x0 > width) continue;
        const sag = rand(depth[0], depth[1]);
        const c = color(i + (layer === back ? 2 : 0));
        const d = `M ${x0.toFixed(1)} 0 Q ${(x0 + span / 2).toFixed(1)} ${(sag * 2).toFixed(1)} ${x1.toFixed(1)} 0`;
        const path = svg('path', { d, class: cls });
        path.style.setProperty('--c', c);
        const crinkle = svg('path', { d, class: 'ny-crinkle' });
        layer.append(path, crinkle);

        if (layer === front) {
          for (let p = 0; p < 7; p++) {
            const t = rand(.08, .92);
            perches.push({ x: x0 + span * t, y: 4 * sag * t * (1 - t), swag: i });
          }
          /* Ribbons drop from the low point and from the tack at each end. */
          for (const [rx, ry, turns] of [
            [x0 + span / 2, sag, Math.round(rand(4, 7))],
            [x0 + rand(2, 6), 1, Math.round(rand(2, 5))],
            ...(Math.random() < .5 ? [[x0 + span * .25, sag * .75, Math.round(rand(2, 4))] as const] : [])
          ] as const) {
            const curl = svg('path', { d: ribbon(rx, ry, turns), class: 'ny-streamer' });
            curl.style.setProperty('--c', color(i + 1 + turns));
            curl.style.setProperty('--d', `${-rand(0, 3)}s`);
            curl.style.setProperty('--sw', `${rand(2.4, 3.8)}s`);
            front.append(curl);
          }
        }
      }
    }

    /* Confetti caught on the garland, flipping as it catches the light. */
    const shapes = ['rect', 'circle', 'squiggle'] as const;
    for (const [n, { x, y, swag }] of perches.entries()) {
      const shape = shapes[n % shapes.length];
      const g = svg('g', { transform: `translate(${x.toFixed(1)} ${(y + rand(1, 7)).toFixed(1)}) rotate(${Math.round(rand(0, 180))})` });
      const piece = shape === 'rect'
        ? svg('rect', { x: -3.5, y: -2, width: 7, height: 4, rx: .7 })
        : shape === 'circle'
          ? svg('circle', { r: 2.4 })
          : svg('path', { d: 'M -5 0 q 1.25 -2.5 2.5 0 t 2.5 0 t 2.5 0 t 2.5 0', class: 'is-line' });
      piece.setAttribute('class', `ny-speck ${piece.getAttribute('class') ?? ''}`.trim());
      piece.style.setProperty('--c', color(swag + 1 + (n % 4)));
      piece.style.setProperty('--d', `${-rand(0, 2)}s`);
      piece.style.setProperty('--fl', `${rand(1, 2.2)}s`);
      g.append(piece);
      front.append(g);
    }
    host.append(s);
  };

  /* Every so often a piece shakes loose and flutters down. */
  let timer = 0;
  const shed = () => {
    timer = window.setTimeout(shed, rand(1400, 3200));
    if (document.hidden || !perches.length || host.getBoundingClientRect().top < -40) return;
    const { x, y } = perches[Math.floor(Math.random() * perches.length)];
    const bit = document.createElement('span');
    bit.className = `ny-shed${Math.random() < .35 ? ' is-round' : ''}`;
    bit.style.cssText = `left:${x}px;top:${y}px;--c:${randomColor()};--dx:${rand(-30, 30).toFixed(0)}px;` +
      `--fall:${rand(50, 110).toFixed(0)}px;--spin:${rand(360, 900).toFixed(0)}deg;--t:${rand(2.2, 3.6).toFixed(2)}s`;
    bit.addEventListener('animationend', () => bit.remove(), { once: true });
    host.append(bit);
  };

  draw();
  if (!ctx.reduceMotion.matches) timer = window.setTimeout(shed, 1200);
  let frame = 0;
  const onResize = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(draw); };
  addEventListener('resize', onResize);
  ctx.cleanup(() => { clearTimeout(timer); removeEventListener('resize', onResize); host.remove(); });
}

/* ---------- Countdown, midnight, and fireworks ---------- */
const pad = (n: number) => String(n).padStart(2, '0');

function countdown(ctx: Ctx) {
  const header = document.querySelector<HTMLElement>('.gh-site-header');
  if (!header) return;
  const banner = document.createElement('div');
  banner.className = 'ny-banner';
  let last = ctx.now();

  const render = () => {
    const d = ctx.now();
    const nye = d.getMonth() === 11 && d.getDate() === 31;
    const newYearsDay = d.getMonth() === 0 && d.getDate() === 1;

    // Watched the clock roll over with the page open. That's the big one.
    if (last.getFullYear() < d.getFullYear()) celebrate(ctx, 'full');
    last = d;

    if (nye) {
      const midnight = new Date(d.getFullYear() + 1, 0, 1).getTime();
      const left = Math.max(0, Math.floor((midnight - d.getTime()) / 1000));
      const time = `${pad(Math.floor(left / 3600))}:${pad(Math.floor(left / 60) % 60)}:${pad(left % 60)}`;
      banner.setAttribute('role', 'timer');
      banner.innerHTML = `<span aria-hidden="true">🎆</span><b>${time}</b><span>until ${d.getFullYear() + 1}</span>`;
    } else if (newYearsDay) {
      banner.setAttribute('role', 'status');
      banner.innerHTML = `<span aria-hidden="true">🎉</span><span>Happy New Year! Welcome to ${d.getFullYear()}.</span>`;
    }
    if ((nye || newYearsDay) && !banner.isConnected) header.querySelector('.gh-site-tabs')?.after(banner);
    if (!nye && !newYearsDay) banner.remove();
  };

  render();
  const timer = window.setInterval(render, 1000);
  ctx.cleanup(() => { clearInterval(timer); banner.remove(); });

  // Missed midnight? You still get a little show the first time you visit in the new year.
  const d = ctx.now();
  if (d.getMonth() === 0 && d.getDate() <= 6) setTimeout(() => celebrate(ctx, 'short'), 900);
}

function celebrate(ctx: Ctx, kind: 'full' | 'short') {
  if (!ctx.isOn() || showing) return;
  const year = ctx.now().getFullYear();
  const key = `bbb-ny-celebrated-${year}`;
  try {
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, '1');
  } catch { /* still celebrate */ }
  show(ctx, kind === 'full' ? 8000 : 3500, 'Happy New Year!', `Welcome to ${year}.`);
}

let showing = false;
let stopShow: (() => void) | null = null;
function show(ctx: Ctx, ms: number, title: string, sub: string) {
  if (showing || !ctx.isOn()) return;
  showing = true;
  const toast = document.createElement('div');
  toast.className = 'ny-toast';
  toast.setAttribute('role', 'status');
  toast.innerHTML = `<strong>🎉 ${title}</strong><span>${sub}</span>`;
  toast.style.animationDuration = `${Math.max(4000, ms)}ms`;

  if (ctx.reduceMotion.matches) {
    document.body.append(toast);
    const timer = setTimeout(() => stopShow?.(), 4000);
    stopShow = () => { clearTimeout(timer); toast.remove(); showing = false; stopShow = null; };
    return;
  }

  const dim = document.createElement('div');
  dim.className = 'ny-dim';
  dim.setAttribute('aria-hidden', 'true');
  document.body.append(dim, toast);
  const display = fireworks(ms);
  stopShow = () => { display.stop(); dim.remove(); toast.remove(); showing = false; stopShow = null; };
  display.done.then(() => {
    dim.classList.add('out');
    setTimeout(() => stopShow?.(), 800);
  });
}

type Particle = { x: number; y: number; vx: number; vy: number; life: number; max: number; c: string };
type Rocket = { x: number; y: number; ty: number; vy: number; c: string };

function fireworks(ms: number) {
  let stopped = false;
  let canvasRef: HTMLCanvasElement | null = null;
  const done = new Promise<void>((resolve) => {
    const canvas = document.createElement('canvas');
    canvas.className = 'ny-fireworks';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.append(canvas);
    canvasRef = canvas;
    const g = canvas.getContext('2d');
    if (!g) { canvas.remove(); resolve(); return; }
    const dpr = devicePixelRatio || 1;
    const W = innerWidth;
    const H = innerHeight;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    g.scale(dpr, dpr);

    const colors = ['--fest-c1', '--fest-c2', '--fest-c3', '--fest-c4', '--fest-c5', '--fest-trim'].map(resolveColor);
    const pick = () => colors[Math.floor(Math.random() * colors.length)];
    const rockets: Rocket[] = [];
    const particles: Particle[] = [];
    const begin = performance.now();
    let nextLaunch = begin;

    const launch = () => {
      rockets.push({ x: W * (.12 + Math.random() * .76), y: H, ty: H * (.12 + Math.random() * .33), vy: -(H / 60) * (.9 + Math.random() * .3), c: pick() });
    };
    const burst = (r: Rocket) => {
      const n = 48 + Math.floor(Math.random() * 30);
      const second = pick();
      for (let i = 0; i < n; i++) {
        const a = (Math.PI * 2 * i) / n + Math.random() * .2;
        const speed = 1.4 + Math.random() * 3;
        const max = 55 + Math.random() * 35;
        particles.push({ x: r.x, y: r.y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, life: max, max, c: i % 4 ? r.c : second });
      }
    };

    const tick = (t: number) => {
      if (stopped) { canvas.remove(); resolve(); return; }
      if (t - begin < ms && t >= nextLaunch) { launch(); nextLaunch = t + 280 + Math.random() * 380; }

      g.globalCompositeOperation = 'destination-out';
      g.fillStyle = 'rgb(0 0 0 / .28)';
      g.fillRect(0, 0, W, H);
      g.globalCompositeOperation = 'lighter';

      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.y += r.vy;
        r.vy *= .985;
        g.fillStyle = r.c;
        g.beginPath();
        g.arc(r.x, r.y, 2, 0, Math.PI * 2);
        g.fill();
        if (r.y <= r.ty || r.vy > -1) { burst(r); rockets.splice(i, 1); }
      }
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.vx *= .985;
        p.vy = p.vy * .985 + .045;
        p.x += p.vx;
        p.y += p.vy;
        p.life--;
        if (p.life <= 0) { particles.splice(i, 1); continue; }
        g.globalAlpha = p.life / p.max;
        g.fillStyle = p.c;
        g.beginPath();
        g.arc(p.x, p.y, 1.8, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;

      if (t - begin < ms || rockets.length || particles.length) requestAnimationFrame(tick);
      else { canvas.remove(); resolve(); }
    };
    requestAnimationFrame(tick);
  });
  return { done, stop: () => { stopped = true; canvasRef?.remove(); } };
}

/* ---------- The year, spelled out in the calendar ---------- */
const DIGITS: Record<string, string> = {
  0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111',
  4: '101101111001001', 5: '111100111001111', 6: '111100111101111', 7: '111001001010010',
  8: '111101111101111', 9: '111101111001111'
};

function calendars(ctx: Ctx) {
  const touched: HTMLElement[] = [];
  const d = ctx.now();
  const incoming = incomingYear(d);
  const outgoing = incoming - 1;

  document.querySelectorAll<HTMLElement>('.gh-calendar-grid').forEach((grid, gi) => {
    const cells = Array.from(grid.children) as HTMLElement[];
    cells.forEach((cell, i) => {
      if (!cell.dataset.level) return;
      const rd = Math.floor(i / 7) * .028;
      cell.style.setProperty('--rd', `${rd}s`);
      cell.style.setProperty('--sd', `${rd + .7 + Math.random() * 3}s`);
      touched.push(cell);
    });
    if (gi !== 0) return;

    let posts = 0;
    for (const cell of cells) {
      const m = cell.title.match(/^(\d+) posts? on (.+)$/);
      if (m && new Date(m[2]).getFullYear() === outgoing) posts += Number(m[1]);
    }
    const message = `🎆 ${posts} ${posts === 1 ? 'post' : 'posts'} in ${outgoing}. Let's beat it in ${incoming}.`;

    const endCol = Math.ceil(cells.length / 7) - 2;
    const startCol = endCol - 14;
    if (startCol < 0) return;
    String(incoming).split('').forEach((digit, di) => {
      const glyph = DIGITS[digit];
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 3; c++) {
          if (glyph[r * 3 + c] !== '1') continue;
          const cell = cells[(startCol + di * 4 + c) * 7 + r + 1];
          if (!cell?.dataset.level) continue;
          cell.classList.add('ny-digit');
          cell.style.setProperty('--c', `var(${di % 2 ? '--fest-c4' : '--fest-c2'})`);
          cell.dataset.festTitle = cell.title;
          cell.title = message;
        }
      }
    });
  });

  ctx.cleanup(() => {
    for (const cell of touched) {
      cell.classList.remove('ny-digit');
      if (cell.dataset.festTitle !== undefined) { cell.title = cell.dataset.festTitle; delete cell.dataset.festTitle; }
    }
  });
}

/* ---------- Party poppers, clinks, and the confetti pile ---------- */
function confetti(x: number, y: number, count: number) {
  for (let i = 0; i < count; i++) {
    const piece = document.createElement('span');
    piece.className = 'ny-confetti';
    piece.style.left = `${x + scrollX}px`;
    piece.style.top = `${y + scrollY}px`;
    piece.style.setProperty('--c', randomColor());
    piece.style.setProperty('--x', `${-75 + Math.random() * 100}px`);
    piece.style.setProperty('--up', `${-28 - Math.random() * 38}px`);
    piece.style.setProperty('--down', `${35 + Math.random() * 55}px`);
    piece.style.setProperty('--r', `${(Math.random() - .5) * 1080}deg`);
    piece.style.setProperty('--w', `${4 + Math.random() * 4}px`);
    piece.style.setProperty('--t', `${.8 + Math.random() * .4}s`);
    document.body.append(piece);
    setTimeout(() => piece.remove(), 1300);
  }
}

function poppers(ctx: Ctx) {
  const pins = document.querySelectorAll<HTMLElement>('.gh-pin');
  const lastPop = new WeakMap<HTMLElement, number>();
  const onEnter = (e: Event) => {
    if (ctx.reduceMotion.matches) return;
    const pin = e.currentTarget as HTMLElement;
    const t = performance.now();
    if (t - (lastPop.get(pin) ?? 0) < 1500) return;
    lastPop.set(pin, t);
    const box = pin.getBoundingClientRect();
    confetti(box.right - 16, box.top + 6, 16);
  };
  pins.forEach((pin) => pin.addEventListener('mouseenter', onEnter));
  ctx.cleanup(() => pins.forEach((pin) => pin.removeEventListener('mouseenter', onEnter)));
}

function clinks(ctx: Ctx) {
  if (ctx.reduceMotion.matches || !('IntersectionObserver' in window)) return;
  const icons = Array.from(document.querySelectorAll('.gh-timeline-month'))
    .map((month) => month.querySelector<HTMLElement>('.gh-timeline-icon'))
    .filter((icon): icon is HTMLElement => !!icon);
  const added: HTMLElement[] = [];
  const io = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      io.unobserve(entry.target);
      const glass = document.createElement('span');
      glass.className = 'ny-clink';
      glass.setAttribute('aria-hidden', 'true');
      glass.textContent = '🥂';
      entry.target.append(glass);
      added.push(glass);
      setTimeout(() => glass.remove(), 1700);
    }
  }, { threshold: 1 });
  icons.forEach((icon) => io.observe(icon));
  ctx.cleanup(() => { io.disconnect(); added.forEach((g) => g.remove()); });
}

function confettiPile(ctx: Ctx) {
  const footer = document.querySelector<HTMLElement>('.gh-footer');
  if (!footer) return;
  const pile = document.createElement('div');
  pile.className = 'ny-pile';
  pile.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 90; i++) {
    const bit = document.createElement('i');
    bit.style.setProperty('--l', `${Math.random() * 99}%`);
    bit.style.setProperty('--b', `${Math.random() * 5}px`);
    bit.style.setProperty('--w', `${4 + Math.random() * 4}px`);
    bit.style.setProperty('--r', `${Math.random() * 180}deg`);
    bit.style.setProperty('--c', randomColor());
    pile.append(bit);
  }
  footer.prepend(pile);
  ctx.cleanup(() => pile.remove());
}

/* ---------- Ball drop ---------- */
function ballDrop(ctx: Ctx) {
  if (showing) return;
  const year = incomingYear(ctx.now());
  if (ctx.reduceMotion.matches) { show(ctx, 0, 'Happy New Year!', `Here's to ${year}.`); return; }
  const header = document.querySelector('.gh-site-header');
  const from = Math.max(0, (header?.getBoundingClientRect().bottom ?? 60) - 20);
  const ball = document.createElement('div');
  ball.className = 'ny-ball';
  ball.setAttribute('aria-hidden', 'true');
  ball.style.setProperty('--from', `${from}px`);
  ball.style.setProperty('--to', `${innerHeight * .58}px`);
  document.body.append(ball);
  ball.addEventListener('animationend', (e) => {
    if (e.animationName !== 'ny-drop') return;
    const box = ball.getBoundingClientRect();
    sparks(box.left + box.width / 2, box.top + box.height / 2, 'var(--fest-trim)', { count: 16, reach: 60, size: 5, time: .7 });
    ball.remove();
    show(ctx, 4500, 'Happy New Year!', `Here's to ${year}.`);
  });
}

export const newyear: Season = {
  id: 'newyear',
  className: 'ny',
  emoji: '🎆',
  storageKey: 'bbb-festive-newyear',
  offTitle: 'Ring in the new year',
  enable(ctx) {
    ctx.cleanup(() => stopShow?.());
    streamers(ctx);
    countdown(ctx);
    let frame = 0;
    portraitHalo(ctx, {
      head: 'var(--fest-trim)',
      onFrame: (x, y, c) => { if (frame++ % 2 === 0) sparks(x, y, c, { count: 2, reach: 18, size: 3, time: .45 }); }
    });
    calendars(ctx);
    poppers(ctx);
    clinks(ctx);
    confettiPile(ctx);
    footerNote(ctx, '· Shipped with ❤️ and black-eyed peas');
  },
  phrases: (ctx) => [`git tag v${incomingYear(ctx.now())}`],
  egg: ballDrop
};
