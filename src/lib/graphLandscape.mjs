import { haze, seeded } from './nebulaDust.mjs';

// Domain centers are display coordinates. Distance and depth have no investigative meaning.
const clouds = {
  Identity: [-0.41, -0.55, -0.37, '#a489ff'],
  Network: [0.25, -0.55, 0.24, '#54caff'],
  Email: [-0.74, 0.05, 0.13, '#ffb25a'],
  Cloud: [0.015, -0.025, 0.46, '#56ffe4'],
  Application: [0.74, -0.065, -0.24, '#ac8aff'],
  File: [-0.32, 0.51, 0.24, '#7be6aa'],
  Host: [0.41, 0.45, -0.4, '#55baff'],
};
const lime = '#deff58',
  ice = '#88eeff',
  white = '#ffffed';
const clamp = (x, low, high) => Math.min(high, Math.max(low, x));

export function layoutGraph({ questions, domains, routes }) {
  const points = new Map();
  for (const domain of domains) {
    const [cx, cy, cz, color] = clouds[domain.name];
    for (const q of questions.filter((q) => q.category === domain.name)) {
      // Seed by question ID so sorting the catalog can't rearrange a cluster.
      const hub = q.id === domain.id;
      const random = seeded(Number(q.id.slice(1)) * 65537 + 23);
      const azimuth = random() * Math.PI * 2;
      const latitude = 2 * random() - 1;
      const radius = hub ? 0 : 0.18 * random() ** 0.55 + 0.028;
      const disk = radius * Math.sqrt(1 - latitude ** 2);
      const x = cx + Math.cos(azimuth) * disk;
      const y = cy + Math.sin(azimuth) * disk * 1.42 - (x - cx) * 0.46;
      const z = cz + latitude * radius * 1.5;
      points.set(q.id, { ...q, x, y, z, color, hub });
    }
  }
  const paths = routes.map(({ source, target, decision }, index) => {
    const a = points.get(source),
      b = points.get(target);
    const cross = a.category !== b.category;
    return { a, b, decision, cross, index };
  });
  // A continuous highlight around the seven domains. Resolve each leg against
  // the published routes so a changed dataset can never create a fictitious link.
  const sequence = ['Q5', 'Q7', 'Q2', 'Q6', 'Q4', 'Q3', 'Q1', 'Q5'];
  const tour = sequence
    .slice(1)
    .map((id, i) => paths.find((p) => p.a.id === sequence[i] && p.b.id === id)?.index);
  return { points, paths, tour: tour.every(Number.isInteger) ? tour : [] };
}

// Cache radial light sprites. The moving canvas only composites small sprites and short trails.
function sprite(color) {
  const img = document.createElement('canvas');
  img.width = img.height = 128;
  const ctx = img.getContext('2d');
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [pos, alpha] of [
    [0, 'ff'],
    [0.09, 'ad'],
    [0.25, '59'],
    [0.55, '1d'],
    [1, '00'],
  ])
    gradient.addColorStop(pos, color + alpha);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  return img;
}
const glows = new Map();
function glow(ctx, x, y, r, color, alpha = 1, ratio = 1) {
  if (!glows.has(color)) glows.set(color, sprite(color));
  ctx.globalAlpha = alpha;
  ctx.drawImage(glows.get(color), x - r, y - r * ratio, r * 2, r * 2 * ratio);
}
function dot(ctx, x, y, r, color, alpha = 1) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}
function line(ctx, a, b, color, width, alpha) {
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}
function sky(ctx, w, h) {
  const random = seeded(4863);
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, w * 0.47, h * 0.43, w * 0.68, '#174a72', 0.46, (0.68 * h) / w);
  glow(ctx, w * 0.37, h * 0.62, w * 0.38, '#463588', 0.23, (0.5 * h) / w);
  for (let i = 0; i < (w * h) / 165; i++) {
    const x = random() * w,
      y = random() * h,
      r = random() ** 4;
    const color = random() < 0.48 ? (y < h * 0.5 ? '#ffbd62' : lime) : ice;
    dot(ctx, x, y, 0.27 + r * 0.6, color, 0.08 + 0.38 * r);
    if (r > 0.8) glow(ctx, x, y, 4, color, 0.22);
  }
}

function edge(ctx, r, alpha, width, color) {
  ctx.globalAlpha = alpha;
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.moveTo(r.a.x, r.a.y);
  ctx.quadraticCurveTo(r.x, r.y, r.b.x, r.b.y);
  ctx.stroke();
}
function light(ctx, p, size, color) {
  glow(ctx, p.x, p.y, size * 13, color, 0.36);
  glow(ctx, p.x, p.y, size * 5, color, 0.9);
  glow(ctx, p.x, p.y, size * 11, color, 0.74, 0.048);
  dot(ctx, p.x, p.y, size, white);
}
function along(r, t) {
  const s = 1 - t;
  return {
    x: s * s * r.a.x + 2 * s * t * r.x + t * t * r.b.x,
    y: s * s * r.a.y + 2 * s * t * r.y + t * t * r.b.y,
  };
}
function trail(ctx, r, t) {
  const len = r.bright ? 0.235 : 0.095;
  let p = along(r, t);
  for (let i = 1; i <= 9; i++) {
    const next = along(r, Math.max(0, t - (len * i) / 9));
    line(ctx, p, next, r.color, r.bright ? 2.35 : 1.1, (10 - i) / 10);
    p = next;
  }
  const head = along(r, t);
  glow(ctx, head.x, head.y, r.bright ? 23 : 8, r.color, 0.82);
  dot(ctx, head.x, head.y, r.bright ? 1.8 : 1, white);
}

// The Lab projects its recorded occurrences over this exact camera. It supplies
// its own motion so no illustrative route plays over an investigation.
export function mountLandscape(stage, model, choose, onProject) {
  const contexts = [...stage.querySelectorAll('canvas')].map((el) => el.getContext('2d'));
  const [base, motion] = contexts;
  if (!base || (!onProject && !motion)) throw Error('Canvas unavailable');
  const labels = [...stage.querySelectorAll('.land-label')];
  const { points, paths, tour } = layoutGraph(model);
  const hubs = model.domains.map(({ id }) => points.get(id));
  let state = { zoom: 1, paused: true },
    yaw = 0,
    pitch = 0;
  let locations = new Map(),
    trails = [],
    beacons = [],
    journey = [];
  let opening = 1,
    motes = [];
  let panX = 0,
    panY = 0;
  let w,
    h,
    scale,
    drag,
    visible = false,
    frame = 0,
    dirty = true,
    last = 0,
    clock = 0;
  const pad = onProject ? 0 : 80;

  // Project the same volume for drawing, labels and picking. The camera can
  // orbit all the way around it, with a little extra spread on narrow screens.
  function render() {
    base.clearRect(0, -pad, w, h + 2 * pad);
    sky(base, w, h);
    const { selected, step, example, zoom, bands = [], activeDomain } = state;
    const bandHeight = Math.min(66, h * 0.205);
    const top = bands.length * bandHeight;
    const layerY = new Map(bands.map((name, i) => [name, (i + 0.5) * bandHeight]));
    const fieldHeight = h - top;
    const small = w < 620,
      unit = onProject ? Math.min(0.77, Math.max(0.5, w / 740)) : small ? 0.72 : 1;
    const sx = Math.min(w * 0.46, h * (example ? 1.12 : 1.44)),
      sy = Math.min(fieldHeight * 0.47, w * 0.77);
    const spread = 1 - (1 - opening) ** 3;
    const cos = Math.cos(yaw),
      sin = Math.sin(yaw),
      up = Math.cos(pitch),
      tilt = Math.sin(pitch);
    const localHeight = example ? 1 : clamp(sx / (sy * 1.43), 0.56, 1);
    function camera({ x, y, z, category }, level = 0) {
      // The portrait frame needs more space between domains without stretching
      // each cluster into a column. Scale local offsets around their center.
      if (category) {
        const [cx, cy] = clouds[category];
        y = cy + (y - cy) * localHeight;
        x = cx + (x - cx) * (1 + (1 - localHeight) * 0.39);
      }
      const u = x * cos + z * sin,
        v = z * cos - x * sin;
      const depth = v * up + y * tilt;
      const k = 1 / (1 - 0.215 * depth);
      const vertical = (y * up - v * tilt) * k;
      return {
        x: u * sx * k,
        y: sy * (example ? vertical * 0.27 + 0.57 - level * 0.575 * spread : vertical),
        depth,
        k,
      };
    }
    const focus = points.get(selected);
    const origin = focus ? camera(focus) : { x: 0, y: 0 };
    function project(point, level) {
      const p = camera(point, level);
      p.x = w * (0.5 + panX) + p.x * zoom - origin.x * (zoom - 1);
      p.y = top + fieldHeight * ((example ? 0.53 : 0.51) + panY) + p.y * zoom - origin.y * (zoom - 1);
      return p;
    }

    locations = new Map();
    for (const p of points.values()) locations.set(p.id, project(p));
    trails = [];
    beacons = [];
    journey = [];
    motes = [];
    const checks = [locations.get(model.layers[0].id)];
    if (example) {
      checks.push(project({ x: -0.33, y: 0, z: 0.1 }, 1), project({ x: 0.14, y: 0, z: -0.12 }, 2));
    }

    // Soft wisps sit at different depths around the real clusters. Their
    // coordinates turn with the graph, while the distant stars stay still.
    const random = seeded(156791);
    const dim = selected ? 0.42 : 1;
    function atmosphere(center, level, color) {
      const anchor = project(center, level);
      const angle = example ? -0.04 : -0.37 + 0.48 * Math.sin(center.x * 5 + yaw);
      const radius = sx * (example ? 1.16 : 0.43) * zoom * anchor.k;
      const thickness = sy * (example ? 0.36 : 0.61) * zoom * anchor.k * Math.sqrt(localHeight);
      haze(base, anchor, radius * 1.55, thickness * 1.45, angle, color, 0.19 * dim);
      glow(base, anchor.x, anchor.y, radius, color, 0.12 * dim, thickness / radius);
      for (let i = 0; i < 9; i++) {
        const offset = (random() - 0.5) * (example ? 1.55 : 0.55);
        const p = project(
          {
            x: center.x + offset,
            y: center.y + (random() - 0.5) * 0.29 - offset * 0.47,
            z: center.z + (random() - 0.5) * 0.61,
          },
          level,
        );
        const a = angle + (random() - 0.5) * 0.72;
        haze(
          base,
          p,
          radius * (0.4 + random() * 0.66),
          thickness * (0.14 + random() * 0.56),
          a,
          color,
          0.14 * dim,
        );
      }
      // Fine dust stays visually smaller than even the most distant question.
      base.fillStyle = color;
      const count = example ? 1700 : 690;
      for (let i = 0; i < count; i++) {
        const r = random() ** 0.8,
          t = random() * 6.283;
        const x = Math.cos(t) * r * (example ? 0.95 : 0.35);
        const p = project(
          {
            x: center.x + x,
            y: center.y + Math.sin(t) * r * 0.39 - x * 0.48,
            z: center.z + (random() - 0.5) * r * 0.7,
          },
          level,
        );
        const size = (0.32 + 0.78 * random()) * unit;
        base.globalAlpha = (1 - r * 0.76) * dim * 0.64;
        base.fillRect(p.x, p.y, size, size);
        if (i % 23 === 0) motes.push({ p, color, t, r });
      }
    }
    if (example) {
      atmosphere({ x: 0, y: 0, z: 0 }, 0, lime);
      atmosphere({ x: 0, y: 0, z: 0 }, 1, ice);
      atmosphere({ x: 0, y: 0, z: 0 }, 2, '#be9aff');
    } else {
      for (const hub of hubs) atmosphere(hub, 0, hub.color);
    }
    for (const [name, y] of layerY) {
      const color = name === 'vendor' ? ice : '#efbd73';
      const center = { x: w * 0.55, y };
      haze(base, center, w * 0.67, bandHeight * 0.7, -0.035, color, 0.48);
      glow(base, center.x, y, w * 0.52, color, 0.22, bandHeight / w);
      base.fillStyle = color;
      for (let i = 0; i < w * 1.6; i++) {
        const offset = random() - 0.5;
        base.globalAlpha = 0.58 * random();
        base.fillRect(
          w * (0.5 + offset),
          y + bandHeight * ((random() - 0.5) * random() * 0.53 - offset * 0.21),
          1,
          1,
        );
      }
    }
    const neighbors = new Set();
    for (const path of paths) {
      const { a: source, b: target, index, cross } = path;
      const a = locations.get(source.id),
        b = locations.get(target.id);
      const active = source.id === selected;
      if (active) neighbors.add(target.id);
      // Curve the longer links through space. Separate parallel decisions.
      const bow = ((index % 7) - 3) * (cross ? 0.068 : 0.023);
      const color = active ? lime : cross ? ice : example ? lime : source.color;
      const r = {
        a,
        b,
        x: (a.x + b.x) / 2 - (b.y - a.y) * bow,
        y: (a.y + b.y) / 2 + (b.x - a.x) * bow,
        color,
        index,
        bright: active || (cross && source.hub && target.hub),
      };
      const alpha = active
        ? 0.9
        : selected || example
          ? 0.04
          : r.bright
            ? 0.42
            : cross
              ? 0.084
              : small
                ? 0.129
                : 0.18;
      edge(
        base,
        r,
        alpha * (active ? 1 : clamp(0.85 + a.depth * 0.42, 0.43, 1)),
        active ? 1.65 : r.bright ? 1.04 : cross ? 0.68 : 0.75,
        color,
      );
      if (!onProject && (active || (!selected && !example && index % 43 === 0))) trails.push(r);
      if (!onProject && !selected && !example && r.bright) {
        const leg = tour.indexOf(index);
        if (leg >= 0) journey[leg] = r;
      }
    }
    for (const point of points.values()) {
      const p = locations.get(point.id),
        active = point.id === selected;
      const strong = active || neighbors.has(point.id);
      const fade =
        activeDomain && point.category !== activeDomain
          ? 0.53
          : selected && !strong
            ? 0.25
            : example
              ? 0.6
              : clamp(0.84 + p.depth * 0.43, 0.38, 1);
      const color = strong || example ? lime : point.color;
      const size = unit * (1.48 + p.depth * 0.72) * Math.sqrt(zoom) * (example ? 0.76 : 1);
      glow(base, p.x, p.y, size * 6.3, color, fade * (small ? 0.42 : 0.56));
      dot(base, p.x, p.y, size, white, fade);
      if ((point.hub && !example && !selected) || strong) {
        light(base, p, (active ? 3.65 : strong ? 1.65 : 3.7) * unit, color);
        if (!strong || active) beacons.push({ p, color });
      }
      if (strong) {
        base.globalAlpha = 0.93;
        base.strokeStyle = lime;
        base.lineWidth = 1.2;
        base.beginPath();
        base.arc(p.x, p.y, active ? 11 : 7, 0, Math.PI * 2);
        base.stroke();
      }
    }
    if (example) {
      checks.forEach((p, i) => {
        const color = [lime, ice, '#be9aff'][i];
        if (i > 0) {
          const a = checks[0];
          const r = {
            a,
            b: p,
            x: (a.x + p.x) / 2 + (i === 1 ? -1 : 1) * sx * 0.25,
            y: (a.y + p.y) / 2,
            index: i,
            color,
            bright: true,
          };
          edge(base, r, 0.92, 1.65, color);
          trails.push(r);
        }
        light(base, p, i === step ? 5 : 3.2, color);
        beacons.push({ p, color });
      });
    }

    if (onProject) {
      const hub = hubs.find((q) => q.category === activeDomain);
      if (hub) {
        const p = locations.get(hub.id);
        glow(base, p.x, p.y, Math.min(68, w * 0.12), lime, 0.4);
      }
      onProject({ locations, layerY, top, w, h });
      return;
    }
    // Keep nearby domain names distinct when looking through the volume edge-on.
    const placed = [];
    for (const el of labels) {
      const layer = el.dataset.layer;
      const p = layer ? checks[Number(layer)] : locations.get(el.dataset.node);
      if (!p || Boolean(layer) !== !!example) continue;
      const half = el.offsetWidth / 2 + 5;
      const x = clamp(p.x, half, w - half);
      const hidden = p.x < 0 || p.x > w || p.y < 0 || p.y > h;
      let y = Math.max(45, p.y);
      if (!hidden) {
        for (let offset = 0; offset < 7; offset++) {
          const test = y + (offset % 2 === 0 ? 1 : -1) * Math.ceil(offset / 2) * 44;
          if (
            test >= 42 &&
            test <= h &&
            !placed.some((q) => Math.abs(x - q.x) < half + q.half && Math.abs(test - q.y) < 43)
          ) {
            y = test;
            break;
          }
        }
        placed.push({ x, y, half });
        if (Math.abs(y - p.y) > 14) line(base, p, { x, y: y - 30 }, ice, 0.8, 0.52);
      }
      el.style.left = x + 'px';
      el.style.top = y + 'px';
      el.style.visibility = hidden ? 'hidden' : 'visible';
    }
  }
  function animate() {
    motion.clearRect(0, -pad, w, h + 2 * pad);
    motion.globalCompositeOperation = 'lighter';
    for (const { p, color, t, r } of motes) {
      const phase = clock * 0.00034 + t * 3;
      const x = p.x + Math.sin(phase) * r * 19 * p.k,
        y = p.y + Math.cos(phase) * r * 8 * p.k;
      const pulse = 0.42 + 0.38 * Math.cos(t + clock * 0.001);
      glow(motion, x, y, 4 * p.k, color, pulse * 0.55);
      dot(motion, x, y, 0.72 * p.k, white, pulse);
    }
    for (const r of trails) trail(motion, r, (clock / (r.bright ? 3200 : 4600) + r.index * 0.618034) % 1);
    if (journey.length === tour.length && journey.length) {
      const progress = (clock / 1780 + 0.68) % journey.length;
      const leg = Math.floor(progress);
      const t = progress - leg;
      const r = journey[leg];
      const previous = journey[(leg + journey.length - 1) % journey.length];
      edge(motion, previous, (1 - t) * 0.7, 1.6, lime);
      let head = r.a;
      for (let i = 1; i <= 32; i++) {
        const p = along(r, (t * i) / 32);
        line(motion, head, p, lime, 5, 0.1);
        line(motion, head, p, lime, 1.9, 0.55 + i / 74);
        glow(motion, p.x, p.y, 11, lime, 0.15);
        head = p;
      }
      light(motion, head, w < 620 ? 2.6 : 3.6, lime);
    }
    beacons.forEach(({ p, color }, i) =>
      glow(motion, p.x, p.y, 45 + 13 * Math.sin(clock * 0.002 + i), color, 0.28),
    );
  }
  function tick(now) {
    frame = 0;
    if (!visible || document.hidden || !w || !h) return;
    if (dirty || now - last >= 32) {
      const elapsed = Math.min(64, now - last);
      if (!state.paused) clock += elapsed;
      if (opening < 1) {
        opening = state.paused ? 1 : Math.min(1, opening + elapsed / 850);
        dirty = true;
      }
      last = now;
      if (dirty) render();
      if (!onProject) animate();
      dirty = false;
    }
    if (!state.paused) request();
  }
  function request() {
    if (!frame && visible && !document.hidden) frame = requestAnimationFrame(tick);
  }
  function invalidate() {
    dirty = true;
    request();
  }
  const resize = new ResizeObserver(() => {
    w = stage.clientWidth;
    h = stage.clientHeight;
    scale = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(4e6 / (w * (h + 2 * pad))));
    for (const { canvas } of contexts) {
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round((h + 2 * pad) * scale);
      canvas.style.width = w + 'px';
      canvas.style.height = h + 2 * pad + 'px';
      canvas.getContext('2d').setTransform(scale, 0, 0, scale, 0, pad * scale);
    }
    invalidate();
  });
  resize.observe(stage);
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    request();
  });
  observer.observe(stage);
  const events = new AbortController();
  function on(target, name, fn) {
    target.addEventListener(name, fn, { signal: events.signal });
  }
  on(document, 'visibilitychange', request);
  on(stage, 'pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0 || e.target !== stage) return;
    stage.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, yaw, pitch, panX, panY };
  });
  on(stage, 'pointermove', (e) => {
    if (!drag || !e.isPrimary) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (Math.hypot(dx, dy) > 5) drag.moved = true;
    if (!drag.moved) return;
    if (state.zoom > 1) {
      const limit = 0.5 * state.zoom;
      panX = clamp(drag.panX + dx / w, -limit, limit);
      panY = clamp(drag.panY + dy / h, -limit, limit);
    } else {
      yaw = drag.yaw + (dx / w) * Math.PI;
      pitch = clamp(drag.pitch + (dy / h) * 1.7, -1.1, 1.1);
    }
    invalidate();
  });
  on(stage, 'pointerup', (e) => {
    if (!drag || !e.isPrimary) return;
    if (choose && !drag.moved && !state.example) {
      const rect = stage.getBoundingClientRect();
      let best = e.pointerType === 'touch' ? 20 : 12,
        id = null;
      for (const [key, p] of locations) {
        const d = Math.hypot(e.clientX - rect.left - p.x, e.clientY - rect.top - p.y);
        if (d < best) {
          id = key;
          best = d;
        }
      }
      choose(id);
    }
    drag = null;
    invalidate();
  });
  on(stage, 'pointercancel', () => {
    drag = null;
    invalidate();
  });
  return {
    update(next) {
      if (next.example !== state.example) opening = next.example && !next.paused ? 0 : 1;
      if (next.selected !== state.selected || next.zoom === 1) {
        panX = panY = 0;
      } else if (next.zoom !== state.zoom) {
        panX *= next.zoom / state.zoom;
        panY *= next.zoom / state.zoom;
      }
      state = next;
      invalidate();
    },
    reset() {
      yaw = pitch = 0;
      invalidate();
    },
    destroy() {
      resize.disconnect();
      observer.disconnect();
      events.abort();
      cancelAnimationFrame(frame);
    },
  };
}
