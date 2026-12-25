/*
  Shared engine for the seasonal decorations. Each season is a module that decorates the
  page in enable() and registers its own teardown through ctx.cleanup, so the toggle can
  take everything back down cleanly.

  Only loaded in season (see src/components/Festive.astro), which keeps the listing pages
  at zero script the rest of the year.
*/

export type SeasonId = 'christmas' | 'newyear';

export interface Ctx {
  root: HTMLElement;
  reduceMotion: MediaQueryList;
  now: () => Date;
  color: (i: number) => string;
  cleanup: (fn: () => void) => void;
  isOn: () => boolean;
}

export interface Season {
  id: SeasonId;
  className: string;
  emoji: string;
  storageKey: string;
  offTitle: string;
  enable: (ctx: Ctx) => void;
  /** Typed phrases that trigger the season's easter egg. */
  phrases: (ctx: Ctx) => string[];
  egg: (ctx: Ctx) => void;
}

export const PALETTE = ['--fest-c1', '--fest-c2', '--fest-c3', '--fest-c4', '--fest-c5'];
export const color = (i: number) => `var(${PALETTE[i % PALETTE.length]})`;
export const randomColor = () => color(Math.floor(Math.random() * PALETTE.length));

/** Resolves once the stylesheet is in, so nothing flashes unstyled. */
export const loadStyles = (href: string) =>
  new Promise<void>((resolve) => {
    if (document.querySelector(`link[href="${href}"]`)) return resolve();
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    link.onload = link.onerror = () => resolve();
    document.head.append(link);
  });

const SVG_NS = 'http://www.w3.org/2000/svg';
export const svg = (tag: string, attrs: Record<string, string | number>) => {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
};

/** Canvas can't read light-dark(), so let the browser resolve a palette color to rgb. */
export const resolveColor = (cssVar: string) => {
  const probe = document.createElement('span');
  probe.style.color = `var(${cssVar})`;
  document.body.append(probe);
  const value = getComputedStyle(probe).color;
  probe.remove();
  return value;
};

export function sparks(x: number, y: number, c: string, opts: { count?: number; reach?: number; size?: number; time?: number } = {}) {
  const { count = 6, reach = 14, size = 4, time = .5 } = opts;
  for (let i = 0; i < count; i++) {
    const spark = document.createElement('span');
    spark.className = 'fest-spark';
    spark.style.left = `${x + scrollX}px`;
    spark.style.top = `${y + scrollY}px`;
    spark.style.setProperty('--c', c);
    spark.style.setProperty('--s', `${size}px`);
    spark.style.setProperty('--t', `${time}s`);
    const a = (Math.PI * 2 * i) / count + Math.random() * .5;
    const r = reach * (.6 + Math.random() * .6);
    spark.style.setProperty('--x', `${Math.cos(a) * r}px`);
    spark.style.setProperty('--y', `${Math.sin(a) * r}px`);
    document.body.append(spark);
    setTimeout(() => spark.remove(), time * 1000 + 100);
  }
}

/** Every so often, a light races around the profile picture. */
export function portraitHalo(ctx: Ctx, opts: { head?: string; onFrame?: (x: number, y: number, c: string) => void } = {}) {
  const portrait = document.querySelector<HTMLImageElement>('.gh-portrait');
  if (!portrait || ctx.reduceMotion.matches) return;
  const wrap = document.createElement('div');
  wrap.className = 'fest-portrait-host';
  const halo = document.createElement('span');
  halo.className = 'fest-halo';
  halo.setAttribute('aria-hidden', 'true');
  if (opts.head) halo.style.setProperty('--head', opts.head);
  portrait.replaceWith(wrap);
  wrap.append(portrait, halo);

  let timer = 0;
  let frame = 0;
  const ease = (t: number) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const spin = () => {
    const laps = Math.random() < .35 ? 2 : 1;
    const dir = Math.random() < .5 ? 1 : -1;
    const c = randomColor();
    const duration = 1400 + laps * 600;
    halo.style.setProperty('--c', c);
    const begin = performance.now();
    const step = (t: number) => {
      const p = Math.min(1, (t - begin) / duration);
      const angle = ease(p) * 360 * laps * dir;
      halo.style.setProperty('--fest-a', `${angle}deg`);
      halo.style.opacity = String(p < .12 ? p / .12 : p > .85 ? (1 - p) / .15 : 1);
      if (opts.onFrame) {
        const box = wrap.getBoundingClientRect();
        // The bright end of the gradient sits at 99% of the turn, just shy of the start angle.
        const rad = ((angle - 4) * Math.PI) / 180;
        const r = box.width / 2 + 2;
        opts.onFrame(box.left + box.width / 2 + Math.sin(rad) * r, box.top + box.height / 2 - Math.cos(rad) * r, c);
      }
      if (p < 1) frame = requestAnimationFrame(step);
      else { halo.style.opacity = '0'; timer = window.setTimeout(spin, 3000 + Math.random() * 7000); }
    };
    frame = requestAnimationFrame(step);
  };
  timer = window.setTimeout(spin, 1200);
  ctx.cleanup(() => { clearTimeout(timer); cancelAnimationFrame(frame); wrap.replaceWith(portrait); });
}

/** Adds a line next to the copyright in the footer. */
export function footerNote(ctx: Ctx, text: string) {
  const credit = document.querySelector('.gh-footer-credit');
  if (!credit) return;
  const note = document.createElement('span');
  note.className = 'fest-footer-note';
  note.textContent = text;
  credit.append(note);
  ctx.cleanup(() => note.remove());
}

/**
 * Redraws when the element changes width. A window resize listener misses the case where
 * content rendered after load (the accountability island) brings in a scrollbar.
 */
export function redrawOnResize(el: HTMLElement, draw: () => void) {
  let width = el.clientWidth;
  let frame = 0;
  const ro = new ResizeObserver(() => {
    if (el.clientWidth === width) return;
    width = el.clientWidth;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(draw);
  });
  ro.observe(el);
  return () => { ro.disconnect(); cancelAnimationFrame(frame); };
}

/** Celebrates a click on the accountability page's "Cheer me on" button. */
export function onCheer(ctx: Ctx, burst: (x: number, y: number) => void) {
  /* Delegated, because the button belongs to a Preact island that renders after this runs. */
  const onClick = (e: MouseEvent) => {
    const button = (e.target as Element | null)?.closest?.('.ac-button');
    if (!button || ctx.reduceMotion.matches) return;
    const box = button.getBoundingClientRect();
    burst(box.left + box.width / 2, box.top + box.height / 2);
  };
  document.addEventListener('click', onClick);
  ctx.cleanup(() => document.removeEventListener('click', onClick));
}

/* ---------- Season, clock, and preferences ---------- */

const params = new URL(location.href).searchParams;

/* ?now=2026-12-31T23:59:50 fakes the clock so the countdown and midnight can be tested. */
const offset = (() => {
  const fake = params.get('now');
  const parsed = fake ? new Date(fake).getTime() : NaN;
  return Number.isNaN(parsed) ? 0 : parsed - Date.now();
})();
export const now = () => new Date(Date.now() + offset);

export function seasonFor(date: Date): SeasonId | null {
  const forced = params.get('festive');
  if (forced === 'christmas' || forced === 'newyear') return forced;
  if (forced === '0') return null;
  const month = date.getMonth();
  const day = date.getDate();
  if (month === 11 && day <= 26) return 'christmas';
  if ((month === 11 && day >= 27) || (month === 0 && day <= 6)) return 'newyear';
  return forced === '1' ? 'christmas' : null;
}

const readPref = (key: string) => {
  try { return localStorage.getItem(key) !== 'off'; } catch { return true; }
};
const writePref = (key: string, on: boolean) => {
  try { on ? localStorage.removeItem(key) : localStorage.setItem(key, 'off'); } catch { /* storage is optional */ }
};

/* ---------- Engine ---------- */

export function start(season: Season) {
  const root = document.documentElement;
  const cleanups: (() => void)[] = [];
  const ctx: Ctx = {
    root,
    reduceMotion: matchMedia('(prefers-reduced-motion: reduce)'),
    now,
    color,
    cleanup: (fn) => cleanups.push(fn),
    isOn: () => root.classList.contains('fest-on')
  };

  const enable = () => {
    if (ctx.isOn()) return;
    root.classList.add('fest-on', season.className);
    season.enable(ctx);
  };
  const disable = () => {
    root.classList.remove('fest-on', season.className);
    while (cleanups.length) cleanups.pop()!();
  };

  const on = readPref(season.storageKey);
  root.classList.add('fest-season');
  buildToggle(season, on, (next) => {
    next ? enable() : disable();
    writePref(season.storageKey, next);
  });
  listenForEggs(season, ctx);
  if (on) enable();
}

function buildToggle(season: Season, on: boolean, onChange: (next: boolean) => void) {
  const actions = document.querySelector('.gh-header-actions');
  if (!actions) return;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'fest-toggle';
  button.setAttribute('aria-label', 'Festive decorations');
  const emoji = document.createElement('span');
  emoji.setAttribute('aria-hidden', 'true');
  emoji.textContent = season.emoji;
  button.append(emoji);

  let lastColor = -1;
  const shuffleGlow = () => {
    let next = lastColor;
    while (next === lastColor) next = Math.floor(Math.random() * PALETTE.length);
    lastColor = next;
    button.style.setProperty('--c', color(next));
  };
  shuffleGlow();
  button.addEventListener('animationiteration', shuffleGlow);

  let state = on;
  const sync = () => {
    button.setAttribute('aria-pressed', String(state));
    button.title = state ? 'Turn off the decorations' : season.offTitle;
  };
  sync();
  button.addEventListener('click', () => {
    state = !state;
    onChange(state);
    sync();
  });
  actions.prepend(button);
}

const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];

function listenForEggs(season: Season, ctx: Ctx) {
  let konami = 0;
  let typed = '';
  addEventListener('keydown', (e) => {
    const t = e.target as HTMLElement | null;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    if (!ctx.isOn()) return;
    konami = e.key === KONAMI[konami] ? konami + 1 : e.key === KONAMI[0] ? 1 : 0;
    if (konami === KONAMI.length) { konami = 0; season.egg(ctx); }
    if (e.key.length === 1) {
      typed = (typed + e.key.toLowerCase()).slice(-40);
      if (season.phrases(ctx).some((p) => typed.endsWith(p))) season.egg(ctx);
    }
  });
}
