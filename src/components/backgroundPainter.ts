import type { AnimatedBackground } from './background';

type Theme = 'light' | 'dark';
/** Основа и три цвета рисунка */
type Palette = [base: string, first: string, second: string, third: string];

// Тёмные цвета глубокие, светлые пастельные: текст лежит и прямо на фоне, без блока под ним
const PALETTES: Record<AnimatedBackground, Record<Theme, Palette>> = {
  aurora: {
    dark: ['#07070d', '#3a2f8f', '#5b1470', '#6d1560'],
    light: ['#e6e9f6', '#bcc4fb', '#dcbff5', '#f6c3e4'],
  },
  smoke: {
    dark: ['#0e0d0f', '#6e2622', '#8a3a24', '#2b1517'],
    light: ['#eceff4', '#f3c3b6', '#f8d3b4', '#dde3ee'],
  },
  grid: {
    dark: ['#0a0a0e', '#54208a', '#2c1a92', '#7a2a86'],
    light: ['#e9ecf6', '#cdb9f7', '#b7c6fb', '#efbfee'],
  },
  waves: {
    dark: ['#06070b', '#35325f', '#0f4a55', '#611c28'],
    light: ['#e7ebf3', '#c3c6f1', '#b3dde4', '#f6c9cb'],
  },
  arcs: {
    dark: ['#08080d', '#0c5660', '#242a92', '#8a3a10'],
    light: ['#eaedf5', '#aee3e0', '#bcc6fa', '#fbd0a8'],
  },
  sunset: {
    dark: ['#160818', '#5a0f52', '#8e1f48', '#7a4a10'],
    light: ['#e6e0f5', '#efc4ea', '#fbc3cd', '#fbe0a6'],
  },
};

const KINDS = Object.keys(PALETTES);

const VERTEX = `
attribute vec2 corner;
void main() { gl_Position = vec4(corner, 0.0, 1.0); }`;

const FRAGMENT = `
precision highp float;
uniform vec2 size;
uniform vec2 pointer;
uniform float time;
uniform int kind;
uniform float isDark;
uniform vec3 base;
uniform vec3 first;
uniform vec3 second;
uniform vec3 third;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 345.45));
  p += dot(p, p + 34.345);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
    f.y);
}

float clouds(vec2 p) {
  float sum = 0.0;
  float weight = 0.5;
  for (int i = 0; i < 4; i++) {
    sum += weight * noise(p);
    p = mat2(0.8, 0.6, -0.6, 0.8) * p * 2.0 + 7.3;
    weight *= 0.5;
  }
  return sum;
}

float glow(vec2 p, vec2 center, float radius) {
  vec2 d = (p - center) / radius;
  return exp(-dot(d, d));
}

// edge: правый верхний угол экрана, центр в нуле
vec3 aurora(vec2 p, vec2 edge) {
  vec3 color = base;
  float pulse = sin(time * 0.35);
  color = mix(color, first, 0.85 * glow(p, vec2(0.12 * sin(time * 0.13), 0.06 * pulse), 0.5 + 0.06 * pulse));
  color = mix(color, second, 0.9 * glow(p, vec2(-edge.x, edge.y) * (0.95 + 0.06 * pulse), 0.55));
  color = mix(color, third, 0.9 * glow(p, vec2(edge.x, -edge.y) * (0.95 - 0.06 * pulse), 0.6));
  return color;
}

vec3 smoke(vec2 p) {
  p *= 1.9;
  float t = time * 0.045;
  vec2 bend = vec2(clouds(p + vec2(0.0, -t * 2.0)), clouds(p + vec2(5.2, 1.3 - t)));
  vec2 curl = vec2(clouds(p + 2.6 * bend + vec2(1.7, 9.2 - t)), clouds(p + 2.6 * bend + vec2(8.3, 2.8 + t)));
  float density = clouds(p + 2.4 * curl);
  vec3 color = mix(base, third, smoothstep(0.36, 0.56, density));
  color = mix(color, first, smoothstep(0.47, 0.72, density));
  return mix(color, second, 0.6 * smoothstep(0.56, 0.9, density * curl.x * 2.0));
}

vec3 grid(vec2 p, vec2 edge) {
  vec3 color = base;
  for (int i = 0; i < 9; i++) {
    float n = float(i);
    vec2 center = edge * vec2(
      sin(n * 2.4 + time * (0.05 + 0.009 * n)),
      cos(n * 3.7 + time * (0.06 - 0.004 * n)));
    vec3 tint = mod(n, 3.0) < 0.5 ? first : mod(n, 3.0) < 1.5 ? second : third;
    color = mix(color, tint, 0.85 * glow(p, center, 0.13 + 0.05 * sin(n * 1.9)));
  }
  return color;
}

vec3 waves(vec2 p) {
  float t = time * 0.09;
  vec2 q = p;
  for (int i = 1; i < 4; i++) {
    float n = float(i);
    q.x += 0.42 / n * sin(n * 2.1 * q.y + t * 1.7 + n);
    q.y += 0.36 / n * cos(n * 1.8 * q.x - t * 1.3 + n * 2.0);
  }
  vec3 color = mix(base, first, pow(0.5 + 0.5 * sin(3.0 * q.x + 2.0 * q.y + t), 2.0));
  color = mix(color, second, 0.8 * pow(0.5 + 0.5 * sin(2.6 * q.y - 1.4 * q.x + 2.0 - t), 4.0));
  return mix(color, third, 0.8 * pow(0.5 + 0.5 * sin(3.4 * q.x - 2.2 * q.y + 4.0), 7.0));
}

vec3 arcs(vec2 p, vec2 edge) {
  vec2 center = vec2(edge.x * 0.75, edge.y * 0.7) + pointer * vec2(0.3, 0.25)
    + 0.08 * vec2(sin(time * 0.17), cos(time * 0.21));
  float radius = length((p - center) * vec2(0.8, 1.0)) + 0.05 * sin(3.0 * p.y + time * 0.2);
  float turn = radius * 4.2 - time * 0.08;
  vec3 color = mix(base, first, pow(0.5 + 0.5 * cos(turn), 2.0));
  color = mix(color, second, pow(0.5 + 0.5 * cos(turn - 2.1), 2.0));
  return mix(color, third, 0.9 * pow(0.5 + 0.5 * cos(turn - 4.2), 3.0));
}

vec3 sunset(vec2 p, vec2 edge) {
  float height = 0.5 - 0.5 * p.y / edge.y;
  height += 0.05 * sin(p.x * 2.2 + time * 0.22) + 0.03 * sin(p.x * 4.7 - time * 0.3)
    + 0.05 * pointer.y + 0.04 * pointer.x * p.x;
  vec3 color = mix(base, first, smoothstep(0.05, 0.42, height));
  color = mix(color, second, smoothstep(0.35, 0.68, height));
  return mix(color, third, smoothstep(0.62, 1.0, height));
}

void main() {
  float side = min(size.x, size.y);
  vec2 p = (gl_FragCoord.xy - 0.5 * size) / side;
  vec2 edge = 0.5 * size / side;
  vec3 color;
  if (kind == 0) color = aurora(p, edge);
  else if (kind == 1) color = smoke(p);
  else if (kind == 2) color = grid(p, edge);
  else if (kind == 3) color = waves(p);
  else if (kind == 4) color = arcs(p, edge);
  else color = sunset(p, edge);

  // В тёмной теме слишком яркие места приглушаем, чтобы серый текст читался везде
  float light = dot(pow(color, vec3(2.2)), vec3(0.2126, 0.7152, 0.0722));
  if (isDark > 0.5) color *= pow(min(1.0, 0.045 / max(light, 0.0001)), 0.4545);
  // Лёгкий шум, чтобы на плавных переходах не было видно полос
  color += (hash(gl_FragCoord.xy) - 0.5) / 200.0;
  gl_FragColor = vec4(color, 1.0);
}`;

interface Scene {
  kind: AnimatedBackground;
  theme: Theme;
  /** Секунды */
  time: number;
  /** От -1 до 1 от центра экрана */
  pointer?: [x: number, y: number];
}

const toRgb = (hex: string): [number, number, number] => [
  parseInt(hex.slice(1, 3), 16) / 255,
  parseInt(hex.slice(3, 5), 16) / 255,
  parseInt(hex.slice(5, 7), 16) / 255,
];

/** Рисует фон на холсте любого размера. null, если браузер не умеет WebGL. */
export function createPainter(canvas: HTMLCanvasElement): ((scene: Scene) => void) | null {
  const gl = canvas.getContext('webgl', { antialias: false, depth: false, powerPreference: 'low-power' });
  const program = gl?.createProgram();
  if (!gl || !program) return null;

  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  // Один треугольник накрывает весь холст
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, 'corner');
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);

  const find = (name: string) => gl.getUniformLocation(program, name);
  const size = find('size');
  const pointerAt = find('pointer');
  const timeAt = find('time');
  const kindAt = find('kind');
  const isDark = find('isDark');
  const colors = ['base', 'first', 'second', 'third'].map(find);

  return ({ kind, theme, time, pointer = [0, 0] }) => {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(size, canvas.width, canvas.height);
    gl.uniform2f(pointerAt, ...pointer);
    gl.uniform1f(timeAt, time);
    gl.uniform1i(kindAt, KINDS.indexOf(kind));
    gl.uniform1f(isDark, theme === 'dark' ? 1 : 0);
    PALETTES[kind][theme].forEach((color, index) => gl.uniform3f(colors[index] ?? null, ...toRgb(color)));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}

/** Маленькие картинки фонов для настроек. null, если браузер не умеет WebGL. */
export function drawPreviews(theme: Theme): Record<AnimatedBackground, string> | null {
  const canvas = document.createElement('canvas');
  canvas.width = 200;
  canvas.height = 120;
  const paint = createPainter(canvas);
  if (!paint) return null;
  const draw = (kind: AnimatedBackground) => {
    paint({ kind, theme, time: 12 });
    return canvas.toDataURL();
  };
  return {
    aurora: draw('aurora'),
    smoke: draw('smoke'),
    grid: draw('grid'),
    waves: draw('waves'),
    arcs: draw('arcs'),
    sunset: draw('sunset'),
  };
}
