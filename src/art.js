export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const mix = (a, b, t) => a + (b - a) * t;
export function ease(t) {
  t = clamp(t);
  return t * t * (3 - 2 * t);
}
export function random(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
export function surface(w, h = w) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w);
  c.height = Math.ceil(h);
  return c;
}
export function dot(ctx, x, y, r, color) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = color;
  ctx.fill();
}
export function path(ctx, d, fill, outline, lw = 1) {
  const p = new Path2D(d);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill(p);
  }
  if (outline) {
    ctx.lineWidth = lw;
    ctx.strokeStyle = outline;
    ctx.stroke(p);
  }
}
export function gradient(g, ...colors) {
  colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c));
  return g;
}
export function starPoints(x, y, r, n = 5, inner = 0.48) {
  let d = '';
  for (let i = 0; i < n * 2; i++) {
    const a = (Math.PI * i) / n;
    const size = i % 2 ? r * inner : r;
    d += (i ? ' L' : 'M') + (x + Math.sin(a) * size) + ' ' + (y - Math.cos(a) * size);
  }
  return d + 'Z';
}

const sprites = new Map();
export function glow(ctx, x, y, r, color = '#ffc254') {
  if (!sprites.has(color)) {
    const canvas = surface(96);
    const art = canvas.getContext('2d');
    const light = art.createRadialGradient(48, 48, 0, 48, 48, 48);
    light.addColorStop(0, '#ffffee');
    light.addColorStop(0.11, color + 'e0');
    light.addColorStop(0.38, color + '4a');
    light.addColorStop(1, color + '00');
    art.fillStyle = light;
    art.fillRect(0, 0, 96, 96);
    sprites.set(color, canvas);
  }
  ctx.drawImage(sprites.get(color), x - r, y - r, r * 2, r * 2);
}

export function glint(ctx, x, y, r, color = '#fff3bf') {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(r, r);
  path(ctx, 'M0-1Q.07-.07.78 0Q.07.07 0 1Q-.07.07-.78 0Q-.07-.07 0-1', color);
  ctx.restore();
}

function jewel(c, x, y, r, color) {
  dot(
    c,
    x,
    y,
    r,
    gradient(
      c.createRadialGradient(x - r * 0.35, y - r * 0.46, 0, x, y, r),
      '#fffac0',
      color,
      '#812126'
    )
  );
  dot(c, x - r * 0.3, y - r * 0.4, r * 0.17, 'white');
}

export function crown(c) {
  const gold = gradient(
    c.createLinearGradient(10, 30, 89, 68),
    '#e4800a',
    '#fff398',
    '#ffbb23',
    '#ffdf5c',
    '#ed8b0b'
  );
  const points = [
    [5, 34],
    [26, 26],
    [50, 19],
    [74, 26],
    [95, 34],
  ];
  path(
    c,
    'M5 34Q24 59 26 26Q39 57 50 19Q61 57 74 26Q76 59 95 34L84 73Q50 65 16 73Z',
    gold,
    '#fff5ac',
    1.5
  );
  path(c, 'M16 73Q50 65 84 73L83 79Q50 72 17 79Z', '#ffbc26', '#fff4a3', 1.3);
  for (const [x, y] of points) {
    glow(c, x, y, 10);
    dot(c, x, y, 3.8, '#ffca40');
    dot(c, x - 1, y - 1, 1.75, '#fffee3');
  }
  path(c, 'M50 46L57 56L50 65L43 56Z', '#d83530', '#fff5be', 1.6);
  glint(c, 49, 52, 4);
  for (const x of [28, 72]) jewel(c, x, 58, 3.8, '#ef4633');
}

export function snowman(c) {
  const snow = (x, y, r) =>
    dot(
      c,
      x,
      y,
      r,
      gradient(
        c.createRadialGradient(x - r * 0.3, y - r * 0.35, 1, x, y, r),
        '#fff',
        '#e1f7ff',
        '#88c4ef'
      )
    );
  path(c, 'M32 64L13 47M20 54L21 46M68 65L87 46M80 54L79 45', null, '#925134', 2.6);
  snow(50, 68, 25);
  snow(50, 37, 18);
  const red = gradient(
    c.createLinearGradient(30, 35, 63, 55),
    '#ff8362',
    '#e33131',
    '#9b0d29'
  );
  path(c, 'M55 51Q56 68 72 75L78 65Q66 63 65 50Z', red, '#ffaf6b', 1);
  path(c, 'M32 47Q49 53 67 47Q72 51 67 56Q50 62 32 56Q28 51 32 47', red);
  for (const x of [40, 60]) {
    dot(c, x, 42, 3, '#ff9c91');
    dot(c, mix(x, 50, 0.28), 36, 2.2, '#142340');
    dot(c, mix(x, 50, 0.28) - 0.6, 35.4, 0.65, 'white');
  }
  for (const y of [65, 74, 83]) dot(c, 50, y, 2, '#253657');
  path(c, 'M48 38L61 40L48 42Z', '#ff831a');
  path(c, 'M46 44Q50 47 54 44', null, '#47293d', 1.1);
  path(c, 'M33 27Q36 1 62 9Q70 11 73 22Q63 16 63 28Z', red);
  path(c, 'M33 27Q50 23 66 29', null, '#fffbef', 7);
  snow(74, 22, 5);
}

function globe(c) {
  dot(
    c,
    50,
    46,
    40.5,
    gradient(
      c.createRadialGradient(50, 46, 5, 50, 46, 41),
      '#87cbff12',
      '#93ccff28',
      '#70cbffc9'
    )
  );
  c.save();
  c.translate(17.5, 15);
  c.scale(0.65, 0.65);
  snowman(c);
  c.restore();
  path(c, 'M17 68Q31 64 50 71T83 68Q50 102 17 68', '#d6f3ff');
  const rand = random(56);
  for (let i = 0; i < 105; i++) {
    const a = rand() * TAU;
    const r = rand() * 37;
    if (r > 21 || Math.sin(a) < -0.8) {
      dot(c, 50 + r * Math.cos(a), 46 + r * Math.sin(a), rand() * 0.75 + 0.14, '#fff');
    }
  }
  c.strokeStyle = '#e1ffff';
  c.lineWidth = 0.8;
  c.beginPath();
  c.arc(50, 46, 40.5, 0, TAU);
  c.stroke();
  path(c, 'M17 40Q19 24 35 17M83 57L81 61', null, '#fff', 2.2);
  path(c, 'M25 79Q50 82 75 79L82 92Q50 98 18 92Z', '#ac2131', '#ffdc81', 1.5);
  path(c, 'M23 84Q50 87 77 84', null, '#ffe898', 1.5);
  glint(c, 22, 26, 7);
}

export const heartPath =
  'M50 88C40 78 5 56 5 32C5 9 33 1 50 24C67 1 95 9 95 32C95 56 60 78 50 88Z';

export function parcel(c) {
  const wrap = gradient(
    c.createLinearGradient(14, 40, 85, 80),
    '#fa6353',
    '#c71732',
    '#86112c'
  );
  path(c, 'M14 40H86V90H14Z', wrap, '#ffb356', 1.4);
  path(c, 'M42 40H58V90H42Z', '#ffca56', '#ffe994');
  path(c, 'M14 44H86V52H14Z', '#50021f66');
  for (const x of [26, 74]) for (const y of [60, 78]) glint(c, x, y, 4, '#ffda89');
}

export function lid(c) {
  const ribbon = gradient(
    c.createLinearGradient(25, 20, 65, 46),
    '#fff8af',
    '#ff9e22',
    '#ffec80'
  );
  path(c, 'M50 35C28-12 0 34 50 35C72-12 100 34 50 35', null, ribbon, 6);
  path(c, 'M10 32H90V47H10Z', '#e3253a', '#ffcd76', 1.5);
  path(c, 'M41 32H59V47H41Z', ribbon);
  dot(c, 50, 30, 6, ribbon);
}

function star(c) {
  path(
    c,
    starPoints(50, 54, 47, 5, 0.49),
    gradient(c.createLinearGradient(45, 10, 45, 90), '#fff6bb', '#ffc334', '#ee740d'),
    '#fffbd2',
    2
  );
  for (let i = 0; i < 5; i++) {
    const a = (TAU * i) / 5;
    path(
      c,
      'M50 54L' +
        (50 + Math.sin(a) * 47) +
        ' ' +
        (54 - Math.cos(a) * 47) +
        'L' +
        (50 + Math.sin(a + 0.628) * 23) +
        ' ' +
        (54 - Math.cos(a + 0.628) * 23) +
        'Z',
      '#fffbad6b'
    );
  }
  path(c, starPoints(50, 54, 38, 5, 0.49), null, '#fffdc680', 0.8);
  glint(c, 41, 42, 7);
}

function heart(c) {
  path(
    c,
    heartPath,
    gradient(c.createRadialGradient(34, 29, 0, 52, 51, 58), '#ffaf90', '#ff3246', '#ba103f'),
    '#ffcc97',
    1.5
  );
  path(c, 'M15 32Q17 21 27 21', null, '#ffddbc', 3);
  glint(c, 78, 48, 7);
}

const shapes = [crown, star, snowman, globe, heart, parcel, lid];

export function artwork(index) {
  const canvas = surface(400);
  const ctx = canvas.getContext('2d');
  ctx.scale(4, 4);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  shapes[index](ctx);
  return canvas;
}

/**
 * Picks lit pixels from the illustration (weighted toward edges so snow globe leaves snowman clear)
 * and applies Fisher-Yates shuffle so GPU morph transitions disperse naturally like stardust.
 */
export function samples(canvas, count) {
  const size = canvas.width;
  const rand = random(count + size);
  const data = canvas.getContext('2d').getImageData(0, 0, size, size).data;
  const result = [];
  for (let attempt = 0; result.length < count && attempt < count * 85; attempt++) {
    const x = Math.floor(rand() * size);
    const y = Math.floor(rand() * size);
    const p = (y * size + x) * 4;
    if (data[p + 3] < 125) continue;
    const delta = size * 12;
    const edge = [p - 12, p + 12, p - delta, p + delta].some((i) => (data[i + 3] ?? 0) < 125);
    if (!edge && rand() > 0.17) continue;

    let r = 1.0,
      g = 0.83,
      b = 0.4;
    let color = '#ffd365';
    if (data[p + 2] > data[p] + 12) {
      r = 0.68;
      g = 0.87;
      b = 1.0;
      color = '#addefe';
    } else if (data[p + 1] < 118) {
      r = 1.0;
      g = 0.32;
      b = 0.34;
      color = '#ff5151';
    }
    result.push({
      x: x / size - 0.5,
      y: y / size - 0.5,
      color,
      r,
      g,
      b,
      edge,
      phase: rand() * TAU,
    });
  }
  // Fisher-Yates shuffle for organic cloud morphing
  for (let i = result.length - 1; i > 0; i--) {
    const k = Math.floor(rand() * (i + 1));
    const tmp = result[i];
    result[i] = result[k];
    result[k] = tmp;
  }
  return result;
}
