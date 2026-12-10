<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { SHAPES, SHAPE_ORDER } from './particle-shapes'

/*
 * 全屏 WebGL 背景：流动渐变 + 粒子束。
 * 粒子本身构成一个表面不停凸起的球，随后沿弧线散开、汇聚成各家模型的标志，再回到球体。
 * 整条时间线是连续的形变曲线，没有实体球，也没有阶段硬切。
 * 全部手写 GLSL，不引入第三方图形库；拿不到 WebGL 时退化为静态渐变。
 */
const props = defineProps({
  interval: { type: Number, default: 7000 },
})

const canvas = ref(null)
const label = ref('')
const ready = ref(false)
const failed = ref(false)
let teardown = null

/* ---------------- 着色器 ---------------- */

const BG_VERT = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`

const NOISE = `
float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p *= 2.02;
    a *= 0.5;
  }
  return v;
}
`

// 背景：流动的暖色渐变，中心带一团没有硬边的柔光，跟着粒子束走
const BG_FRAG = `
precision highp float;
uniform vec2 uRes;
uniform vec2 uCenter;
uniform float uRadius;
uniform float uTime;
uniform vec3 uColA;
uniform vec3 uColB;
uniform vec3 uColDeep;
uniform vec3 uTint;
uniform vec3 uWash;
varying vec2 vUv;
${NOISE}
void main() {
  vec2 p = vUv * vec2(uRes.x / uRes.y, 1.0);
  float t = uTime * 0.05;
  vec2 q = vec2(fbm(p * 1.4 + t), fbm(p * 1.4 + vec2(5.2, 1.3) - t));
  vec2 r = vec2(fbm(p * 1.8 + 2.2 * q + vec2(1.7, 9.2) + t * 1.3),
                fbm(p * 1.8 + 2.2 * q + vec2(8.3, 2.8) - t * 1.1));
  float f = fbm(p * 1.6 + 2.4 * r);

  vec3 col = mix(uColA, uColB, smoothstep(0.2, 0.75, f));
  col = mix(col, uColDeep, smoothstep(0.66, 1.0, r.y) * 0.14);
  col = mix(col, vec3(1.0), smoothstep(0.0, 0.6, q.x) * 0.22);

  // 中心柔光：只是让粒子束所在的位置更亮，没有球形边界
  float d = length(vUv * uRes - uCenter) / max(uRadius, 1.0);
  col += uTint * exp(-d * d * 0.8) * 0.22;
  // 标志的浅色向四周晕开，底色仍是暖粉橙与紫蓝的渐变
  col = mix(col, uWash, exp(-d * d * 0.2) * 0.3);
  gl_FragColor = vec4(col, 1.0);
}
`

// 粒子：位置完全在顶点着色器里算，形态由一条连续的形变参数驱动
const PARTICLE_VERT = `
attribute vec3 aSphere;
attribute vec2 aTarget;
attribute float aSeed;
uniform vec2 uRes;
uniform vec2 uCenter;
uniform float uRadius;
uniform float uShapeScale;
uniform float uTime;
uniform float uMorph;
uniform float uScatter;
uniform float uDpr;
uniform vec3 uShapeTint;
uniform vec3 uTint;
uniform vec3 uColDeep;
varying vec4 vColor;
void main() {
  float t = uTime;

  // 球面凸起：几组正弦叠加，正峰平方放大形成鼓包
  float n1 = sin(aSphere.x * 3.1 + t * 1.25) * cos(aSphere.y * 3.1 - t * 1.05);
  float n2 = sin(aSphere.z * 3.6 + t * 0.9);
  float n3 = sin((aSphere.x + aSphere.y + aSphere.z) * 2.4 + t * 0.7);
  float raw = n1 * 0.55 + n2 * 0.3 + n3 * 0.35;
  float bump = raw > 0.0 ? raw * raw * 1.3 : raw * 0.4;
  float amp = 0.13 + 0.05 * sin(t * 0.6);
  vec3 sp = aSphere * (1.0 + amp * bump);

  // 粒子束：按种子分成若干束，各束绕球面来回错动，形成流动的光带
  float stream = floor(aSeed * 7.0);
  float drift = sin(t * 0.22 + stream * 0.9) * 0.85;
  float cd = cos(drift); float sd = sin(drift);
  vec3 q = vec3(sp.x * cd - sp.z * sd, sp.y, sp.x * sd + sp.z * cd);

  float ry = t * 0.32;
  float rx = sin(t * 0.21) * 0.32;
  float cy = cos(ry); float sy = sin(ry);
  float cx = cos(rx); float sx = sin(rx);
  float x1 = q.x * cy - q.z * sy;
  float z1 = q.x * sy + q.z * cy;
  float y2 = q.y * cx - z1 * sx;
  float z2 = q.y * sx + z1 * cx;

  vec2 spherePos = uCenter + vec2(x1, -y2) * uRadius;
  float depth = (z2 + 1.35) / 2.35;

  // 连续形变：每颗粒子按种子错峰出发，整条曲线没有突变
  float m = clamp((uMorph - aSeed * 0.3) / 0.7, 0.0, 1.0);
  m = m * m * (3.0 - 2.0 * m);

  // 粒子束：散开时粒子沿自身方向外推并被噪声打散，形成没有固定形状的流束
  vec2 dir = normalize(vec2(aSphere.x, -aSphere.y) + vec2(cos(aSeed * 40.0), sin(aSeed * 40.0)) * 0.35);
  float push = uScatter * (0.35 + aSeed * 1.15) * uRadius;
  vec2 beamPos = spherePos + dir * push;
  beamPos += vec2(sin(aSeed * 17.0 + t * 0.9), cos(aSeed * 23.0 - t * 0.7)) * uScatter * uRadius * 0.28;

  // 途中沿弧线偏移，轨迹是流线而不是直线
  float arc = sin(m * 3.14159);
  vec2 targetPos = uCenter + aTarget * uShapeScale;
  vec2 pos = mix(beamPos, targetPos, m);
  pos += vec2(cos(aSeed * 6.2832 + t * 0.5), sin(aSeed * 6.2832 + t * 0.5)) * arc * uRadius * 0.32;

  // 球体阶段按球面位置取品牌色的深浅，汇聚后落到品牌主色
  float band = clamp(aSphere.y * 0.5 + 0.5 + (aSeed - 0.5) * 0.4
    + sin(t * 0.5 + aSphere.x * 2.2) * 0.12, 0.0, 1.0);
  vec3 base = mix(uColDeep, uTint, band);
  vec3 col = mix(base, uShapeTint, m);

  float alpha = (0.26 + depth * 0.6) * (0.62 + m * 0.38);
  float size = (1.6 + aSeed * 2.4) * (0.8 + depth * 0.9);
  vColor = vec4(col, alpha);
  gl_PointSize = size * uDpr;

  vec2 clip = (pos / uRes) * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
}
`

const PARTICLE_FRAG = `
precision mediump float;
varying vec4 vColor;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  float soft = smoothstep(0.5, 0.05, d);
  float core = smoothstep(0.22, 0.0, d);
  vec3 col = mix(vColor.rgb, vec3(1.0), core * 0.7);
  float a = soft * soft * vColor.a;
  gl_FragColor = vec4(col * a, a);
}
`

// 球体在桌面端的几个停靠位置与大小比例，按标志轮换
const SPOTS = [
  { x: 0.70, y: 0.46, scale: 1.0 },
  { x: 0.66, y: 0.54, scale: 1.08 },
  { x: 0.74, y: 0.40, scale: 0.92 },
  { x: 0.68, y: 0.50, scale: 1.04 },
]

onMounted(() => {
  const el = canvas.value
  if (!el) return

  const gl = el.getContext("webgl", { antialias: true, alpha: false, premultipliedAlpha: true })
    || el.getContext("experimental-webgl")
  if (!gl) {
    failed.value = true
    ready.value = true
    return
  }

  const compile = (type, source) => {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(shader) || "shader compile failed")
    }
    return shader
  }

  const program = (vert, frag) => {
    const p = gl.createProgram()
    gl.attachShader(p, compile(gl.VERTEX_SHADER, vert))
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, frag))
    gl.linkProgram(p)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(p) || "program link failed")
    }
    return p
  }

  let bgProgram
  let particleProgram
  try {
    bgProgram = program(BG_VERT, BG_FRAG)
    particleProgram = program(PARTICLE_VERT, PARTICLE_FRAG)
  } catch (error) {
    console.warn("[backdrop] WebGL 初始化失败，退化为静态渐变：", error)
    failed.value = true
    ready.value = true
    return
  }

  /* ---------- 形状栅格化：矢量轮廓画进离屏画布，按不透明像素采样目标点 ---------- */
  const GRID = 150
  const probe = document.createElement("canvas")
  probe.width = GRID
  probe.height = GRID
  const pctx = probe.getContext("2d", { willReadFrequently: true })

  function rasterize(shape) {
    const scale = GRID / 24
    pctx.setTransform(1, 0, 0, 1, 0, 0)
    pctx.clearRect(0, 0, GRID, GRID)
    pctx.save()
    pctx.scale(scale, scale)
    pctx.fillStyle = "#fff"
    pctx.strokeStyle = "#fff"
    pctx.lineCap = "round"
    pctx.lineJoin = "round"
    for (const layer of shape.layers) {
      const path = new Path2D(layer.d)
      if (layer.mode === "stroke") {
        pctx.lineWidth = layer.w ?? 0.8
        pctx.stroke(path)
      } else {
        pctx.fill(path, layer.rule ?? "nonzero")
      }
    }
    pctx.restore()
    const data = pctx.getImageData(0, 0, GRID, GRID).data
    const points = []
    for (let y = 0; y < GRID; y++) {
      for (let x = 0; x < GRID; x++) {
        if (data[(y * GRID + x) * 4 + 3] > 70) points.push([x / GRID * 2 - 1, y / GRID * 2 - 1])
      }
    }
    return points
  }

  // 底色固定为暖粉橙与紫蓝的浅色渐变；品牌色只做三成偏移，主体交给粒子束和中心晕染
  const WARM = [255, 222, 204]
  const COOL = [213, 217, 255]
  const mixWhite = (rgb, k) => rgb.map((c) => c / 255 + (1 - c / 255) * k)
  const toward = (base, tint, t) => base.map((c, i) => c / 255 + (tint[i] - c / 255) * t)
  const targets = SHAPE_ORDER.map((key, index) => {
    const shape = SHAPES[key]
    const pts = rasterize(shape)
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
    for (const [x, y] of pts) {
      if (x < minX) minX = x
      if (x > maxX) maxX = x
      if (y < minY) minY = y
      if (y > maxY) maxY = y
    }
    const ox = (minX + maxX) / 2
    const oy = (minY + maxY) / 2
    const span = Math.max(maxX - minX, maxY - minY) || 1
    const lum = (0.299 * shape.rgb[0] + 0.587 * shape.rgb[1] + 0.114 * shape.rgb[2]) / 255
    const lightK = 0.74 + (1 - lum) * 0.16
    const light = mixWhite(shape.rgb, lightK)
    return {
      key,
      label: shape.label,
      rgb: shape.rgb,
      colA: toward(WARM, light, 0.3),
      colB: toward(COOL, light, 0.3),
      colDeep: shape.rgb.map((c) => c / 255),
      light,
      wash: mixWhite(shape.rgb, 0.6),
      spot: SPOTS[index % SPOTS.length],
      points: pts.map(([x, y]) => [(x - ox) / span * 2, (y - oy) / span * 2]),
    }
  })

  /* ---------- 缓冲区 ---------- */
  const quad = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, quad)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)

  let width = 0
  let height = 0
  let dpr = 1
  let count = 0
  let baseRadius = 0
  let sphereBuffer = null
  let seedBuffer = null
  let targetBuffer = null
  let shapeIndex = 0
  let shownLabel = ""

  const aSphere = gl.getAttribLocation(particleProgram, "aSphere")
  const aTarget = gl.getAttribLocation(particleProgram, "aTarget")
  const aSeed = gl.getAttribLocation(particleProgram, "aSeed")

  // 当前值向目标值缓慢逼近：配色、位置、大小都是连续变化
  const cur = {
    a: [...targets[0].colA],
    b: [...targets[0].colB],
    deep: [...targets[0].colDeep],
    x: targets[0].spot.x,
    y: targets[0].spot.y,
    scale: targets[0].spot.scale,
    tint: [...targets[0].colDeep],
    light: [...targets[0].light],
    wash: [...targets[0].wash],
  }

  function build() {
    const rect = el.getBoundingClientRect()
    width = Math.max(320, Math.round(rect.width))
    height = Math.max(320, Math.round(rect.height))
    dpr = Math.min(window.devicePixelRatio || 1, 2)
    el.width = Math.round(width * dpr)
    el.height = Math.round(height * dpr)

    const compact = width < 720
    const next = compact ? 9000 : 24000
    baseRadius = Math.min(width, height) * (compact ? 0.26 : 0.42)

    if (next !== count) {
      count = next
      const sphere = new Float32Array(count * 3)
      const seed = new Float32Array(count)
      const golden = Math.PI * (3 - Math.sqrt(5))
      for (let i = 0; i < count; i++) {
        const y = 1 - (i / (count - 1)) * 2
        const r = Math.sqrt(1 - y * y)
        const theta = golden * i
        sphere[i * 3] = Math.cos(theta) * r
        sphere[i * 3 + 1] = y
        sphere[i * 3 + 2] = Math.sin(theta) * r
        seed[i] = (i * 0.6180339887) % 1
      }
      sphereBuffer = gl.createBuffer()
      gl.bindBuffer(gl.ARRAY_BUFFER, sphereBuffer)
      gl.bufferData(gl.ARRAY_BUFFER, sphere, gl.STATIC_DRAW)
      seedBuffer = gl.createBuffer()
      gl.bindBuffer(gl.ARRAY_BUFFER, seedBuffer)
      gl.bufferData(gl.ARRAY_BUFFER, seed, gl.STATIC_DRAW)
      targetBuffer = gl.createBuffer()
      assign(shapeIndex)
    }
  }

  function assign(index) {
    const target = targets[index]
    if (!target) return
    const pts = target.points
    const total = pts.length
    if (!total || !targetBuffer) return
    const data = new Float32Array(count * 2)
    for (let i = 0; i < count; i++) {
      const src = pts[(i * 7919) % total]
      const jitter = ((i * 0.6180339887) % 1 - 0.5) * 0.035
      data[i * 2] = src[0] + jitter
      data[i * 2 + 1] = src[1] + jitter
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, targetBuffer)
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW)
  }

  /* ---------- 动画主循环 ---------- */
  let raf = 0
  let start = performance.now()
  let visible = true

  const clamp01 = (t) => (t < 0 ? 0 : t > 1 ? 1 : t)
  const smooth = (t) => {
    const x = clamp01(t)
    return x * x * (3 - 2 * x)
  }

  function frame(now) {
    raf = requestAnimationFrame(frame)
    if (!visible) return
    draw(now)
  }

  function draw(now) {
    const t = (now - start) / 1000
    const cycle = Math.max(3000, props.interval)
    const elapsed = now - start
    const u = (elapsed % cycle) / cycle

    // 一条连续的形变曲线：球体 → 散开 → 标志 → 粒子束 → 新的球体
    // 上升段与回落段各自带一段散开，标志不会凭空消失
    const rise = smooth((u - 0.16) / 0.26)
    const fall = smooth((u - 0.60) / 0.26)
    const morph = rise * (1 - fall)
    const scatterIn = Math.sin(clamp01((u - 0.06) / 0.34) * Math.PI)
    const scatterOut = Math.sin(clamp01((u - 0.52) / 0.40) * Math.PI)
    const scatter = Math.max(scatterIn * (1 - rise), scatterOut * (1 - fall))

    // 目标在形变为 0 的窗口里切换，切换时粒子全在球面上，看不到跳变
    const idx = Math.floor(elapsed / cycle) % targets.length
    if (idx !== shapeIndex && targets[idx] && targets[idx].points.length) {
      shapeIndex = idx
      assign(shapeIndex)
    }

    const goal = targets[shapeIndex]
    const wantLabel = morph > 0.92 ? goal.label : ""
    if (wantLabel !== shownLabel) {
      shownLabel = wantLabel
      label.value = wantLabel
    }

    // 配色、位置、大小向当前标志的目标值逼近
    const k = 0.04
    for (let i = 0; i < 3; i++) {
      cur.a[i] += (goal.colA[i] - cur.a[i]) * k
      cur.b[i] += (goal.colB[i] - cur.b[i]) * k
      cur.deep[i] += (goal.colDeep[i] - cur.deep[i]) * k
      cur.tint[i] += (goal.colDeep[i] - cur.tint[i]) * k
      cur.light[i] += (goal.light[i] - cur.light[i]) * k
      cur.wash[i] += (goal.wash[i] - cur.wash[i]) * k
    }
    cur.x += (goal.spot.x - cur.x) * k
    cur.y += (goal.spot.y - cur.y) * k
    cur.scale += (goal.spot.scale - cur.scale) * k

    const compact = width < 720
    const cx = compact ? width * 0.5 : width * cur.x
    const cy = compact ? height * 0.14 : height * cur.y
    const radius = baseRadius * (compact ? 1 : cur.scale)

    gl.viewport(0, 0, el.width, el.height)
    gl.disable(gl.DEPTH_TEST)

    // 背景
    gl.disable(gl.BLEND)
    gl.useProgram(bgProgram)
    gl.bindBuffer(gl.ARRAY_BUFFER, quad)
    const bgPos = gl.getAttribLocation(bgProgram, "aPos")
    gl.enableVertexAttribArray(bgPos)
    gl.vertexAttribPointer(bgPos, 2, gl.FLOAT, false, 0, 0)
    gl.uniform2f(gl.getUniformLocation(bgProgram, "uRes"), el.width, el.height)
    gl.uniform2f(gl.getUniformLocation(bgProgram, "uCenter"), cx * dpr, cy * dpr)
    gl.uniform1f(gl.getUniformLocation(bgProgram, "uRadius"), radius * dpr)
    gl.uniform1f(gl.getUniformLocation(bgProgram, "uTime"), t)
    gl.uniform3fv(gl.getUniformLocation(bgProgram, "uColA"), cur.a)
    gl.uniform3fv(gl.getUniformLocation(bgProgram, "uColB"), cur.b)
    gl.uniform3fv(gl.getUniformLocation(bgProgram, "uColDeep"), cur.deep)
    gl.uniform3fv(gl.getUniformLocation(bgProgram, "uTint"), cur.light)
    gl.uniform3fv(gl.getUniformLocation(bgProgram, "uWash"), cur.wash)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)

    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)

    // 粒子
    if (count && sphereBuffer && targetBuffer && seedBuffer) {
      gl.useProgram(particleProgram)
      gl.uniform2f(gl.getUniformLocation(particleProgram, "uRes"), el.width, el.height)
      gl.uniform2f(gl.getUniformLocation(particleProgram, "uCenter"), cx * dpr, cy * dpr)
      gl.uniform1f(gl.getUniformLocation(particleProgram, "uRadius"), radius * dpr)
      gl.uniform1f(gl.getUniformLocation(particleProgram, "uShapeScale"), radius * dpr * 0.78)
      gl.uniform1f(gl.getUniformLocation(particleProgram, "uTime"), t)
      gl.uniform1f(gl.getUniformLocation(particleProgram, "uMorph"), morph)
      gl.uniform1f(gl.getUniformLocation(particleProgram, "uScatter"), scatter)
      gl.uniform1f(gl.getUniformLocation(particleProgram, "uDpr"), dpr)
      gl.uniform3fv(gl.getUniformLocation(particleProgram, "uShapeTint"), cur.tint)
      gl.uniform3fv(gl.getUniformLocation(particleProgram, "uTint"), cur.light)
      gl.uniform3fv(gl.getUniformLocation(particleProgram, "uColDeep"), cur.deep)

      gl.bindBuffer(gl.ARRAY_BUFFER, sphereBuffer)
      gl.enableVertexAttribArray(aSphere)
      gl.vertexAttribPointer(aSphere, 3, gl.FLOAT, false, 0, 0)
      gl.bindBuffer(gl.ARRAY_BUFFER, targetBuffer)
      gl.enableVertexAttribArray(aTarget)
      gl.vertexAttribPointer(aTarget, 2, gl.FLOAT, false, 0, 0)
      gl.bindBuffer(gl.ARRAY_BUFFER, seedBuffer)
      gl.enableVertexAttribArray(aSeed)
      gl.vertexAttribPointer(aSeed, 1, gl.FLOAT, false, 0, 0)

      gl.drawArrays(gl.POINTS, 0, count)
    }
  }

  const onResize = () => { build() }
  const observer = new ResizeObserver(onResize)
  observer.observe(el)

  const onVisibility = () => {
    visible = document.visibilityState === "visible"
  }
  document.addEventListener("visibilitychange", onVisibility)

  build()
  ready.value = true
  raf = requestAnimationFrame(frame)

  teardown = () => {
    cancelAnimationFrame(raf)
    observer.disconnect()
    document.removeEventListener("visibilitychange", onVisibility)
  }
})

onBeforeUnmount(() => { teardown?.() })
</script>

<template>
  <div class="backdrop" :class="{ 'is-ready': ready, 'is-fallback': failed }" aria-hidden="true">
    <canvas ref="canvas" class="backdrop-canvas" />
  </div>
</template>
