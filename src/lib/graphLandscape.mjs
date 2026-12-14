// Layout coordinates are visual groupings only. Heights carry no score or ordering.
const peaks = {
  Identity: [-0.385, -0.47, 0.79],
  Network: [0.37, -0.48, 0.93],
  Email: [-0.715, 0.005, 0.59],
  Cloud: [0, -0.015, 1],
  Application: [0.69, 0.07, 0.64],
  File: [-0.335, 0.48, 0.59],
  Host: [0.3, 0.52, 0.74],
};
const lime = '#deff58',
  ice = '#88eeff',
  mint = '#69ffd3',
  white = '#ffffd5';
const clamp = (x, low, high) => Math.min(high, Math.max(low, x));
const ridges = Object.values(peaks);
function elevation(x, z) {
  let h = 0;
  for (const [u, v, r] of ridges) {
    const dx = x - u,
      dz = z - v;
    h +=
      r * Math.exp(-30 * (dx * dx + dz * dz)) +
      0.18 * r * Math.exp(-52 * ((dx + 0.19) ** 2 + (dz - 0.08) ** 2));
  }
  return (
    h * (1 + 0.055 * Math.sin(18 * x + 12 * z) * Math.cos(15 * z - 8 * x)) +
    0.045 * (1 + Math.sin(14 * x - 8 * z) * Math.cos(16 * z + 2 * x))
  );
}

export function layoutGraph({ questions, domains, routes }) {
  const points = new Map();
  for (const domain of domains) {
    const [u, v] = peaks[domain.name];
    let n = 0;
    for (const q of questions.filter((q) => q.category === domain.name)) {
      // A Fermat spiral keeps the same question at the same place across resizes.
      const hub = q.id === domain.id;
      const a = hub ? 0 : ++n * 2.39996323;
      const radius = 0.246 * Math.sqrt(n / domain.count);
      const x = u + Math.cos(a) * radius,
        z = v + Math.sin(a) * radius;
      points.set(q.id, { ...q, x, z, h: elevation(x, z), hub });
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
  let seed = 4863;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, w * 0.47, h * 0.43, w * 0.68, '#157469', 0.54, (0.68 * h) / w);
  glow(ctx, w * 0.4, h * 0.28, w * 0.38, '#688f32', 0.18, (0.5 * h) / w);
  for (let i = 0; i < (w * h) / 230; i++) {
    const x = random() * w,
      y = random() * h,
      r = random() ** 4;
    const color = random() < 0.48 ? (y < h * 0.5 ? '#ffbd62' : lime) : ice;
    dot(ctx, x, y, 0.27 + r * 0.6, color, 0.08 + 0.38 * r);
    if (r > 0.8) glow(ctx, x, y, 4, color, 0.22);
  }
}

// Wire contours are a backdrop. Only the directed curves below represent answer routes.
function surface(ctx, project, size, level, detail) {
  const top = level === 2,
    middle = level === 1;
  const corners = [
    [0, -1.14],
    [1.14, 0],
    [0, 1.14],
    [-1.14, 0],
  ].map(([x, z]) => project(x, z, 0, level));
  ctx.globalCompositeOperation = 'source-over';
  ctx.beginPath();
  corners.forEach((p) => ctx.lineTo(p.x, p.y));
  ctx.closePath();
  ctx.fillStyle = middle ? '#07333b' : '#082218';
  ctx.globalAlpha = level ? 0.58 : 0.45;
  ctx.fill();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = middle ? ice : top ? mint : lime;
  ctx.globalAlpha = 0.57;
  ctx.lineWidth = 1;
  ctx.stroke();
  const steps = middle ? 10 : detail;
  // Group the mesh by illumination so a dense grid needs only a few strokes.
  const bands = Array.from({ length: 24 }, () => new Path2D());
  const grid = [];
  for (let i = 0; i <= steps; i++) {
    const row = [];
    for (let j = 0; j <= steps; j++) {
      const x = ((i - j) * 1.14) / steps,
        z = ((i + j - steps) * 1.14) / steps;
      const h = middle ? 0 : elevation(x, z);
      const p = project(x, z, h, level);
      for (const prev of [row[j - 1], grid[i - 1]?.[j]]) {
        if (!prev) continue;
        const path = bands[Math.min(23, Math.floor(h * 20))];
        path.moveTo(prev.x, prev.y);
        path.lineTo(p.x, p.y);
      }
      if (middle) {
        dot(ctx, p.x, p.y, 1.2, white, 0.84);
        glow(ctx, p.x, p.y, 6, ice, 0.45);
      }
      row.push(p);
    }
    grid.push(row);
  }
  bands.forEach((path, i) => {
    const h = i / 20;
    ctx.strokeStyle = middle ? ice : h > 0.53 ? lime : h > 0.22 ? '#a0f88e' : mint;
    ctx.lineWidth = middle ? 0.82 : 0.58 + h * 0.33;
    ctx.globalAlpha = middle ? 0.36 : 0.095 + h * 0.42;
    ctx.stroke(path);
  });
  if (!middle)
    for (const [x, z] of ridges) {
      const p = project(x, z, elevation(x, z), level);
      glow(ctx, p.x, p.y, size * 0.13, lime, 0.28, 0.7);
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

export function mountLandscape(stage, model, choose) {
  const [base, motion] = [...stage.querySelectorAll('canvas')].map((el) => el.getContext('2d'));
  const labels = [...stage.querySelectorAll('.land-peak')];
  const { points, paths, tour } = layoutGraph(model);
  let state = { zoom: 1, paused: true },
    yaw = 0,
    pitch = 0;
  let locations = new Map(),
    trails = [],
    beacons = [],
    journey = [];
  let opening = 1;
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
  const pad = 80;

  function render() {
    base.clearRect(0, -pad, w, h + 2 * pad);
    sky(base, w, h);
    const { selected, step, example, zoom } = state;
    const small = w < 620,
      tall = h > w * 0.86;
    const sx = Math.min(w * (small ? 0.398 : 0.408), h * (example ? 0.84 : 1.04));
    const sy = Math.min(h, tall ? w * 1.52 : w * 0.85);
    const spread = 1 - (1 - opening) ** 3;
    const depth = (example ? 0.143 : tall ? 0.36 : 0.333) + pitch;
    const lift = example ? 0.119 : tall ? 0.152 : 0.216;
    const focus = points.get(example ? model.layers[0].id : selected);
    // Rotate in the ground plane, then tilt towards the viewer. The same projection
    // drives the wire surface, the question points, labels, hit testing and routes.
    function camera(x, z, height, level = 0) {
      const u = x * Math.cos(yaw) - z * Math.sin(yaw),
        v = z * Math.cos(yaw) + x * Math.sin(yaw);
      const k = 1 / (1 - 0.1 * v);
      const y = depth * v - height * lift * (example && !level ? 0.035 : 1);
      return { x: u * sx * k, y: (y * k + (example ? 0.278 - level * 0.262 * spread : 0)) * sy };
    }
    const origin = focus && !example ? camera(focus.x, focus.z, focus.h) : { x: 0, y: 0 };
    function project(x, z, height, level = 0) {
      const p = camera(x, z, height, level);
      return {
        x: w * (0.5 + panX) + p.x * zoom - origin.x * (zoom - 1),
        y: h * ((example ? 0.524 : 0.514) + panY) + p.y * zoom - origin.y * (zoom - 1),
      };
    }
    const detail = drag || opening < 1 ? 48 : Math.round(clamp((sx * zoom) / 4.7, 50, 145));
    const unit = small ? 0.73 : 1;
    surface(base, project, sx, 0, detail);
    locations = new Map();
    for (const p of points.values()) locations.set(p.id, project(p.x, p.z, p.h));
    trails = [];
    beacons = [];
    journey = [];
    const neighbors = new Set();
    for (const path of paths) {
      const { a: source, b: target, index, cross } = path;
      const a = locations.get(source.id),
        b = locations.get(target.id);
      const active = source.id === selected;
      if (active) neighbors.add(target.id);
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      const jump = clamp(distance * (0.1 + (index % 7) * 0.032), 3, sy * 0.19);
      const color = active ? lime : cross ? ice : example ? lime : mint;
      const r = {
        a,
        b,
        x: (a.x + b.x) / 2,
        y: (a.y + b.y) / 2 - jump,
        color,
        index,
        bright: active || (cross && source.hub && target.hub),
      };
      edge(
        base,
        r,
        active ? 0.88 : selected || example ? 0.04 : r.bright ? 0.62 : cross ? 0.175 : 0.11,
        active ? 1.65 : r.bright ? 1.05 : cross ? 0.76 : 0.62,
        color,
      );
      if (active || (!selected && !example && index % 39 === 0)) trails.push(r);
      if (!selected && !example && r.bright) {
        const leg = tour.indexOf(index);
        if (leg >= 0) journey[leg] = r;
      }
    }
    for (const point of points.values()) {
      const p = locations.get(point.id),
        active = point.id === selected;
      const strong = active || neighbors.has(point.id);
      const fade = selected && !strong ? 0.32 : example ? 0.65 : 0.86;
      const color = point.h > 0.5 || strong || example ? lime : mint;
      const r = unit * (0.94 + point.h * 0.45) * Math.sqrt(zoom);
      glow(base, p.x, p.y, r * 4.8, color, fade * 0.45);
      dot(base, p.x, p.y, r, example ? lime : white, fade);
      if ((point.hub && !example && !selected) || strong) {
        light(base, p, (active ? 3.65 : strong ? 1.65 : 3.3) * unit, color);
        if (!strong || active) beacons.push(p);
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
    const checks = [locations.get(model.layers[0].id)];
    if (example) {
      for (let i = 1; i <= 2; i++) {
        surface(base, project, sx, i, detail);
        const x = i === 1 ? -0.34 : 0.065,
          z = 0.025;
        checks.push(project(x, z, i === 1 ? 0 : elevation(x, z), i));
      }
      checks.forEach((p, i) => {
        const color = i === 1 ? ice : lime;
        if (i > 0) {
          const a = checks[0];
          const r = { a, b: p, x: (a.x + p.x) / 2, y: (a.y + p.y) / 2, index: i, color, bright: true };
          edge(base, r, 0.92, 1.65, color);
          trails.push(r);
        }
        light(base, p, i === step ? 5 : 3.2, color);
        beacons.push(p);
      });
    }
    for (const el of labels) {
      const layer = el.dataset.layer;
      const p = layer ? checks[Number(layer)] : locations.get(el.dataset.node);
      if (!p || Boolean(layer) !== !!example) continue;
      const margin = el.offsetWidth / 2 + 5;
      el.style.left = clamp(p.x, margin, w - margin) + 'px';
      el.style.top = Math.max(45, p.y) + 'px';
      el.style.visibility = p.x < 0 || p.x > w || p.y < 0 || p.y > h ? 'hidden' : 'visible';
    }
  }
  function animate() {
    motion.clearRect(0, -pad, w, h + 2 * pad);
    motion.globalCompositeOperation = 'lighter';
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
    beacons.forEach((p, i) => glow(motion, p.x, p.y, 45 + 13 * Math.sin(clock * 0.002 + i), lime, 0.28));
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
      animate();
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
    for (const { canvas } of [base, motion]) {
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
      yaw = clamp(drag.yaw + dx / w, -0.46, 0.46);
      pitch = clamp(drag.pitch + (dy / h) * 0.22, -0.055, 0.055);
    }
    invalidate();
  });
  on(stage, 'pointerup', (e) => {
    if (!drag || !e.isPrimary) return;
    if (!drag.moved && !state.example) {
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
