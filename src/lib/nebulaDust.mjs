// Gas and dust are atmospheric context only. Hit testing and routes use the
// graph's 3D question positions, never particles from this module.
export function seeded(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

// Precompute a turbulent density field. Reuse the same small texture at
// different orientations and depths, including when the camera is moving.
function densityField(size) {
  const random = seeded(76574);
  const table = Float32Array.from({ length: 65536 }, random);
  function noise(x, y) {
    const i = Math.floor(x),
      j = Math.floor(y);
    const index = (j * 256 + i) & 65535;
    const u = x - i,
      v = y - j;
    const a = u * u * (3 - 2 * u),
      b = v * v * (3 - 2 * v);
    return (
      (1 - b) * ((1 - a) * table[index] + a * table[(index + 1) & 65535]) +
      b * ((1 - a) * table[(index + 256) & 65535] + a * table[(index + 257) & 65535])
    );
  }
  const field = new Uint8ClampedArray(size * size);
  for (let i = 0; i < field.length; i++) {
    const x = (2 * (i % size)) / size - 1,
      y = (2 * Math.floor(i / size)) / size - 1;
    const falloff = Math.max(0, 1 - x * x - y * y);
    if (!falloff) continue;
    const u = x * 3 + 2 * noise(x * 2, y * 2),
      v = y * 3 + 2 * noise(17 + x * 2, 19 + y * 2);
    let density = 0;
    for (let f = 1; f <= 64; f *= 2) {
      density += (noise(u * f, v * f) - 0.5) / Math.sqrt(f);
    }
    field[i] = 220 * falloff ** 2 * Math.max(0, 0.55 + density) ** 2;
  }
  return field;
}

const tints = new Map();
const size = 256;
let field;
function cloudSprite(color) {
  if (tints.has(color)) return tints.get(color);
  field ??= densityField(size);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const pixels = ctx.createImageData(size, size);
  const rgb = parseInt(color.slice(1), 16);
  for (let i = 0; i < field.length; i++) {
    const offset = 4 * i;
    pixels.data[offset] = rgb >> 16;
    pixels.data[offset + 1] = (rgb >> 8) & 255;
    pixels.data[offset + 2] = rgb & 255;
    pixels.data[offset + 3] = field[i];
  }
  ctx.putImageData(pixels, 0, 0);
  tints.set(color, canvas);
  return canvas;
}

export function haze(ctx, p, width, height, angle, color, alpha) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(angle);
  ctx.globalAlpha = alpha;
  ctx.drawImage(cloudSprite(color), -width, -height, width * 2, height * 2);
  ctx.restore();
}
