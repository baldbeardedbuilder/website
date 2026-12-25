import styles from '../../styles/festive-christmas.css?url';
import { color, footerNote, onCheer, portraitHalo, redrawOnResize, sparks, svg, type Ctx, type Season } from './festive-core';

export { styles };

function lights(ctx: Ctx) {
  const header = document.querySelector<HTMLElement>('.gh-site-header');
  if (!header) return;
  const host = document.createElement('div');
  host.className = 'xmas-lights';
  host.setAttribute('aria-hidden', 'true');
  header.append(host);

  const pop = (g: SVGElement, e: MouseEvent) => {
    if (g.classList.contains('popped')) return;
    g.classList.add('popped');
    if (!ctx.reduceMotion.matches) sparks(e.clientX, e.clientY, g.style.getPropertyValue('--c'));
    setTimeout(() => g.classList.remove('popped'), 4000);
  };

  const draw = () => {
    host.replaceChildren();
    const width = header.clientWidth;
    const sag = 14;
    const swags = Math.max(2, Math.round(width / 150));
    const step = width / swags;
    const s = svg('svg', { width, height: sag + 30 });
    let d = 'M 0 0';
    for (let i = 0; i < swags; i++) d += ` Q ${i * step + step / 2} ${sag * 2} ${(i + 1) * step} 0`;
    s.append(svg('path', { d, class: 'xmas-wire' }));

    const perSwag = 4;
    let n = 0;
    for (let i = 0; i < swags; i++) {
      for (let j = 1; j <= perSwag; j++) {
        const t = j / (perSwag + 1);
        const x = i * step + t * step;
        const y = 2 * (1 - t) * t * sag * 2;
        const g = svg('g', { class: 'xmas-bulb', transform: `translate(${x} ${y}) rotate(${(t - .5) * -40})` });
        g.style.setProperty('--c', color(n));
        g.style.setProperty('--d', `${(n % 3) * -0.8}s`);
        g.append(svg('rect', { class: 'socket', x: -2.5, y: 0, width: 5, height: 4, rx: 1 }));
        g.append(svg('ellipse', { class: 'glass', cx: 0, cy: 9.5, rx: 3.6, ry: 6 }));
        g.addEventListener('click', (e) => pop(g, e as MouseEvent));
        s.append(g);
        n++;
      }
    }
    host.append(s);
  };

  draw();
  ctx.cleanup(redrawOnResize(header, draw));
  ctx.cleanup(() => host.remove());
}

const TREE: [number, number][] = [
  [0, 0],
  [1, 0],
  [2, -1], [2, 0], [2, 1],
  [3, -2], [3, -1], [3, 0], [3, 1], [3, 2],
  [4, -1], [4, 0], [4, 1],
  [5, -3], [5, -2], [5, -1], [5, 0], [5, 1], [5, 2], [5, 3],
  [6, 0]
];
const ORNAMENTS = new Set(['3,-2', '3,1', '5,-1', '5,2', '4,0', '5,-3']);

function calendars(ctx: Ctx) {
  const touched: HTMLElement[] = [];
  document.querySelectorAll<HTMLElement>('.gh-calendar-grid').forEach((grid, gi) => {
    const cells = Array.from(grid.children) as HTMLElement[];
    for (const cell of cells) {
      if (!cell.dataset.level) continue;
      cell.style.setProperty('--tw', `${2 + Math.random() * 3}s`);
      cell.style.setProperty('--td', `${-Math.random() * 5}s`);
      touched.push(cell);
    }
    if (gi !== 0) return;
    const center = Math.ceil(cells.length / 7) - 6;
    if (center < 4) return;
    let ornament = 0;
    for (const [r, dc] of TREE) {
      const cell = cells[(center + dc) * 7 + r];
      if (!cell?.dataset.level) continue;
      if (r === 0) {
        cell.classList.add('xmas-star');
        cell.dataset.festTitle = cell.title;
        cell.title = '🎄 Merry Christmas! 0 posts on Dec 25. Go hang out with your family.';
      } else {
        cell.classList.add('xmas-tree');
        if (r === 6) cell.classList.add('xmas-trunk');
        if (ORNAMENTS.has(`${r},${dc}`)) {
          cell.classList.add('xmas-ornament-cell');
          cell.style.setProperty('--c', color(ornament++ + 1));
        }
      }
    }
  });
  ctx.cleanup(() => {
    for (const cell of touched) {
      cell.classList.remove('xmas-star', 'xmas-tree', 'xmas-trunk', 'xmas-ornament-cell');
      if (cell.dataset.festTitle !== undefined) { cell.title = cell.dataset.festTitle; delete cell.dataset.festTitle; }
    }
  });
}

function ornaments(ctx: Ctx) {
  const added: HTMLElement[] = [];
  document.querySelectorAll<HTMLElement>('.gh-pin').forEach((pin, i) => {
    if (i % 2) return;
    const o = document.createElement('span');
    o.className = 'xmas-ornament';
    o.setAttribute('aria-hidden', 'true');
    o.style.setProperty('--c', color(i));
    o.style.setProperty('--len', `${.5 + (i % 3) * .35}rem`);
    o.style.setProperty('--d', `${-i * .7}s`);
    o.innerHTML = '<i></i><b></b>';
    pin.append(o);
    added.push(o);
  });
  document.querySelectorAll<HTMLElement>('.gh-timeline-icon').forEach((icon, i) => {
    icon.style.setProperty('--c', color(i));
    icon.style.setProperty('--d', `${-(i % 5) * .55}s`);
  });
  ctx.cleanup(() => added.forEach((o) => o.remove()));
}

function snowDrift(ctx: Ctx) {
  const footer = document.querySelector<HTMLElement>('.gh-footer');
  if (!footer) return;
  const drift = document.createElement('div');
  drift.className = 'xmas-drift';
  drift.setAttribute('aria-hidden', 'true');
  footer.prepend(drift);
  ctx.cleanup(() => drift.remove());
}

let griswold = false;
function griswoldMode(ctx: Ctx) {
  if (griswold) return;
  griswold = true;
  ctx.root.classList.add('xmas-griswold');
  setTimeout(() => {
    ctx.root.classList.remove('xmas-griswold');
    const out = document.createElement('div');
    out.className = 'xmas-blackout';
    out.setAttribute('role', 'status');
    out.innerHTML = '<p>💥 *pop*<br>Too many lights. The fuse blew.</p>';
    document.body.append(out);
    setTimeout(() => { out.remove(); griswold = false; }, ctx.reduceMotion.matches ? 2200 : 1900);
  }, 3200);
}

export const christmas: Season = {
  id: 'christmas',
  className: 'xmas',
  emoji: '🎄',
  storageKey: 'bbb-festive',
  offTitle: 'Deck the halls',
  enable(ctx) {
    lights(ctx);
    portraitHalo(ctx);
    calendars(ctx);
    ornaments(ctx);
    snowDrift(ctx);
    onCheer(ctx, (x, y) => {
      for (let i = 0; i < 5; i++) sparks(x, y, color(i), { count: 5, reach: 34, size: 5, time: .7 });
    });
    footerNote(ctx, '· Shipped with ❤️ and eggnog');
    ctx.cleanup(() => ctx.root.classList.remove('xmas-griswold'));
  },
  phrases: () => ['git push --force santa'],
  egg: griswoldMode
};
