<script setup>
/**
 * 开场动画 · 终末地（Endfield）工业终端风格
 * - 纸白底 + 细线 HUD + 校准环 + 等宽字遥测 + 橙色信号色 + 硬切转场
 * - 所有时间点按 total 百分比推导：同一套编排适配「首次 15s」与「再次 2.6s」
 * - short: 精简版，隐藏启动日志、缩小校准环
 */
import { onBeforeUnmount, onMounted, ref } from 'vue'

const props = defineProps({
  total: { type: Number, default: 15000 },
  short: { type: Boolean, default: false },
})
const emit = defineEmits(['done'])

const ms = (f) => `${Math.round(props.total * f)}ms`
const anim = (start, dur) => ({
  animationDelay: ms(start),
  animationDuration: ms(dur),
})

const ZH = '澜枢 · 涟雪云'
const LATIN = 'LYANXU LYANXUE'
const NUMBERS = Array.from({ length: 13 }, (_, i) => String(i * 100).padStart(4, '0'))

const bootLog = [
  ['INIT', 'core/runtime', 'OK'],
  ['LOAD', 'api/* · 39', 'OK'],
  ['BIND', 'appid/relay_n1', 'OK'],
  ['AUTH', 'bcrypt · rounds 10', 'OK'],
  ['SYNC', 'stats · tz +08', 'OK'],
]

/* 接口计数：0 → 39 */
const count = ref(0)
let raf = 0
let tCount = 0
function runCount() {
  const t0 = performance.now()
  const dur = props.total * 0.3
  const step = (now) => {
    const p = Math.min(1, (now - t0) / dur)
    count.value = Math.round((1 - Math.pow(1 - p, 3)) * 39)
    if (p < 1) raf = requestAnimationFrame(step)
  }
  raf = requestAnimationFrame(step)
}

const leaving = ref(false)
let tClose = 0
let tDone = 0

function skip() {
  if (leaving.value) return
  leaving.value = true
  clearTimeout(tClose)
  tDone = window.setTimeout(() => emit('done'), 640)
}

function onKey(e) {
  if (e.key === 'Escape' || e.key === ' ') {
    e.preventDefault()
    skip()
  }
}

onMounted(() => {
  document.documentElement.style.overflow = 'hidden'
  window.addEventListener('keydown', onKey)
  tClose = window.setTimeout(skip, props.total)
  tCount = window.setTimeout(runCount, props.total * 0.42)
})

onBeforeUnmount(() => {
  document.documentElement.style.overflow = ''
  window.removeEventListener('keydown', onKey)
  clearTimeout(tClose)
  clearTimeout(tDone)
  clearTimeout(tCount)
  cancelAnimationFrame(raf)
})
</script>

<template>
  <div class="ef" :class="{ leaving, short }" role="dialog" aria-label="开场动画">
    <!-- 纸面 / 网格 -->
    <div class="paper">
      <span class="grid"></span>
      <span class="glow"></span>
      <span class="cross c1"></span>
      <span class="cross c2"></span>
      <span class="cross c3"></span>
    </div>

    <!-- 校准环 -->
    <div class="reticle" :style="anim(0.08, 0.34)">
      <svg viewBox="0 0 400 400" fill="none">
        <g class="spin" stroke="currentColor" stroke-width="1">
          <circle cx="200" cy="200" r="188" stroke-dasharray="2 9" />
          <circle cx="200" cy="200" r="176" stroke-dasharray="1 3" opacity=".45" />
        </g>
        <g stroke="currentColor" stroke-width="1" opacity=".55">
          <circle cx="200" cy="200" r="150" />
          <circle cx="200" cy="200" r="112" stroke-dasharray="7 7" />
          <path d="M200 6v58M200 336v58M6 200h58M336 200h58" />
        </g>
        <g class="spin-slow" stroke="currentColor" stroke-width="1" opacity=".38">
          <path d="M200 44v22M200 334v22M64 200h22M314 200h22" />
          <path d="M104 104l16 16M280 280l16 16M296 104l-16 16M120 280l-16 16" />
        </g>
        <!-- 六臂雪花（品牌内核） -->
        <g stroke="currentColor" stroke-width="1.6" stroke-linecap="square">
          <path d="M200 128v144" />
          <path d="M138 164l124 72" />
          <path d="M262 164l-124 72" />
          <path d="M186 152l14 10 14-10" stroke-width="1.1" />
          <path d="M186 248l14-10 14 10" stroke-width="1.1" />
        </g>
        <rect x="195.5" y="195.5" width="9" height="9" fill="currentColor" />
      </svg>
    </div>

    <!-- HUD 边框 -->
    <div class="hud">
      <i class="corner tl" :style="anim(0.05, 0.1)"></i>
      <i class="corner tr" :style="anim(0.05, 0.1)"></i>
      <i class="corner bl" :style="anim(0.07, 0.1)"></i>
      <i class="corner br" :style="anim(0.07, 0.1)"></i>

      <div class="rule top" :style="anim(0.02, 0.12)"></div>
      <div class="rule bottom" :style="anim(0.03, 0.12)"></div>

      <div class="ticks" :style="anim(0.06, 0.14)">
        <span v-for="n in NUMBERS" :key="n">{{ n }}</span>
      </div>

      <div class="edge left" :style="anim(0.1, 0.14)">
        <span>LYANXU / RELAY NODE</span><b>001</b>
      </div>
      <div class="edge right" :style="anim(0.12, 0.14)">
        <span>SEC · APP BACKEND</span><b>v1.0.0</b>
      </div>
    </div>

    <!-- 主视觉 -->
    <div class="stage">
      <div class="kicker" :style="anim(0.2, 0.1)">
        <i class="sq"></i>
        <span>APP BACKEND AS A SERVICE</span>
        <em>// 039 INTERFACES</em>
      </div>

      <h1 class="zh">
        <span class="mask"><span class="tx" :style="anim(0.25, 0.17)">{{ ZH }}</span></span>
      </h1>

      <div class="sub">
        <span class="line" :style="anim(0.32, 0.16)"></span>
        <span class="latin">
          <span v-for="(c, i) in LATIN" :key="i" :style="anim(0.38 + i * 0.006, 0.06)">{{
            c === ' ' ? '\u00a0' : c
          }}</span>
        </span>
        <span class="line r" :style="anim(0.32, 0.16)"></span>
      </div>

      <div class="meta" :style="anim(0.46, 0.12)">
        <span><b>NODE</b> 001</span>
        <span><b>API</b> {{ String(count).padStart(3, '0') }}</span>
        <span><b>BUILD</b> v1.0.0</span>
        <span><b>TZ</b> UTC+08</span>
      </div>
    </div>

    <!-- 启动日志 -->
    <div v-if="!short" class="log">
      <div class="log-head" :style="anim(0.5, 0.08)">BOOT SEQUENCE / 启动序列</div>
      <div
        v-for="(l, i) in bootLog"
        :key="l[0]"
        class="log-row"
        :style="anim(0.54 + i * 0.032, 0.08)"
      >
        <span class="mk">▸</span>
        <span class="k">{{ l[0] }}</span>
        <span class="d"></span>
        <span class="v">{{ l[1] }}</span>
        <span class="ok">{{ l[2] }}</span>
      </div>
    </div>

    <!-- 就绪印章 -->
    <div class="stamp" :style="anim(0.8, 0.12)">
      <span class="s1">SYSTEM READY</span>
      <span class="s2">系统就绪</span>
    </div>

    <!-- 扫描线 -->
    <div class="scan" :style="anim(0.84, 0.12)"></div>

    <!-- 底栏 -->
    <div class="foot">
      <div class="foot-left" :style="anim(0.14, 0.12)">
        <i class="sq"></i><span>FACILITY 001</span>
      </div>
      <div class="bar">
        <div class="bar-ticks"></div>
        <i :style="{ animationDuration: total + 'ms' }"></i>
      </div>
      <button class="skip" type="button" :style="anim(0.05, 0.1)" @click="skip">
        跳过 SKIP <em>ESC</em>
      </button>
    </div>
  </div>
</template>

<style scoped>
.ef {
  --paper: #eceee9;
  --ink: #14160f;
  --line: rgba(20, 22, 15, 0.18);
  --line-soft: rgba(20, 22, 15, 0.1);
  --sig: #e8450f;
  --mono: ui-monospace, SFMono-Regular, Consolas, 'Roboto Mono', Menlo, monospace;

  position: fixed;
  inset: 0;
  z-index: 900;
  overflow: hidden;
  background: var(--paper);
  color: var(--ink);
  user-select: none;
  display: flex;
  align-items: center;
  justify-content: center;
  animation: cutIn 200ms steps(2, end) both;
}
.ef.leaving {
  animation: wipe 620ms cubic-bezier(0.76, 0, 0.24, 1) forwards;
}
.ef.leaving::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 2px;
  background: var(--sig);
}

/* ---------------- 纸面 ---------------- */
.paper {
  position: absolute;
  inset: 0;
}
.grid {
  position: absolute;
  inset: 0;
  background-image: linear-gradient(var(--line-soft) 1px, transparent 1px),
    linear-gradient(90deg, var(--line-soft) 1px, transparent 1px);
  background-size: 48px 48px;
  background-position: center;
  animation: gridIn 520ms ease-out 60ms both;
}
.glow {
  position: absolute;
  inset: 0;
  background: radial-gradient(
    ellipse 62% 58% at 50% 48%,
    rgba(255, 255, 255, 0.92) 0%,
    rgba(236, 238, 233, 0) 72%
  );
}
.cross {
  position: absolute;
  width: 13px;
  height: 13px;
  animation: fadeIn 300ms ease 340ms both;
}
.cross::before,
.cross::after {
  content: '';
  position: absolute;
  background: var(--ink);
  opacity: 0.45;
}
.cross::before {
  left: 0;
  right: 0;
  top: 6px;
  height: 1px;
}
.cross::after {
  top: 0;
  bottom: 0;
  left: 6px;
  width: 1px;
}
.c1 { left: 12%; top: 22%; }
.c2 { right: 14%; bottom: 26%; }
.c3 { left: 22%; bottom: 18%; }

/* ---------------- 校准环 ---------------- */
.reticle {
  position: absolute;
  width: 620px;
  height: 620px;
  animation-name: reticleIn;
  animation-timing-function: cubic-bezier(0.2, 0.8, 0.2, 1);
  animation-fill-mode: both;
}
.reticle svg { width: 100%; height: 100%; display: block; }
.spin { transform-origin: 200px 200px; animation: spin 46s linear infinite; }
.spin-slow { transform-origin: 200px 200px; animation: spin 90s linear infinite reverse; }

/* ---------------- HUD ---------------- */
.hud { position: absolute; inset: 0; pointer-events: none; }

.corner {
  position: absolute;
  width: 30px;
  height: 30px;
  border: 1.5px solid var(--ink);
  animation-name: snap;
  animation-timing-function: cubic-bezier(0.2, 1.4, 0.4, 1);
  animation-fill-mode: both;
}
.corner.tl { top: 18px; left: 18px; border-right: 0; border-bottom: 0; transform-origin: left top; }
.corner.tr { top: 18px; right: 18px; border-left: 0; border-bottom: 0; transform-origin: right top; }
.corner.bl { bottom: 18px; left: 18px; border-right: 0; border-top: 0; transform-origin: left bottom; }
.corner.br { bottom: 18px; right: 18px; border-left: 0; border-top: 0; transform-origin: right bottom; }

.rule {
  position: absolute;
  left: 66px;
  right: 66px;
  height: 1px;
  background: var(--line);
  transform-origin: left center;
  animation-name: growX;
  animation-timing-function: cubic-bezier(0.6, 0, 0.2, 1);
  animation-fill-mode: both;
}
.rule.top { top: 33px; }
.rule.bottom { bottom: 33px; }

.ticks {
  position: absolute;
  top: 16px;
  left: 66px;
  right: 66px;
  display: flex;
  justify-content: space-between;
  font-family: var(--mono);
  font-size: 9px;
  letter-spacing: 0.08em;
  color: rgba(20, 22, 15, 0.42);
  animation-name: fadeIn;
  animation-timing-function: ease;
  animation-fill-mode: both;
}

.edge {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  writing-mode: vertical-rl;
  font-family: var(--mono);
  font-size: 9.5px;
  letter-spacing: 0.24em;
  color: rgba(20, 22, 15, 0.42);
  display: flex;
  gap: 10px;
  animation-name: fadeIn;
  animation-timing-function: ease;
  animation-fill-mode: both;
}
.edge b { color: var(--sig); font-weight: 600; }
.edge.left { left: 26px; }
.edge.right { right: 26px; transform: translateY(-50%) rotate(180deg); }

/* ---------------- 主视觉 ---------------- */
.stage {
  position: relative;
  z-index: 3;
  text-align: center;
  padding: 0 40px;
  transform: translateY(-6px);
}

.kicker {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  font-family: var(--mono);
  font-size: 10.5px;
  letter-spacing: 0.3em;
  color: rgba(20, 22, 15, 0.62);
  animation-name: fadeUp;
  animation-timing-function: ease-out;
  animation-fill-mode: both;
}
.kicker .sq { width: 5px; height: 5px; background: var(--sig); display: inline-block; }
.kicker em { font-style: normal; color: rgba(20, 22, 15, 0.34); letter-spacing: 0.18em; }

.zh {
  margin: 18px 0 0;
  font-size: clamp(38px, 6.2vw, 82px);
  font-weight: 800;
  letter-spacing: 0.1em;
  text-indent: 0.1em;
  line-height: 1.1;
  color: var(--ink);
}
.zh .mask { display: block; overflow: hidden; padding-bottom: 0.06em; }
.zh .tx {
  display: block;
  animation-name: rise;
  animation-timing-function: cubic-bezier(0.76, 0, 0.24, 1);
  animation-fill-mode: both;
}

.sub {
  margin-top: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 14px;
}
.sub .line {
  display: block;
  height: 1px;
  background: var(--line);
  animation-name: growTo;
  animation-timing-function: cubic-bezier(0.6, 0, 0.2, 1);
  animation-fill-mode: both;
}
.latin {
  font-family: var(--mono);
  font-size: 11px;
  letter-spacing: 0.34em;
  color: rgba(20, 22, 15, 0.6);
  white-space: pre;
}
.latin span {
  display: inline-block;
  animation-name: fadeIn;
  animation-timing-function: ease;
  animation-fill-mode: both;
}

.meta {
  margin-top: 22px;
  display: flex;
  justify-content: center;
  gap: 22px;
  font-family: var(--mono);
  font-size: 10.5px;
  letter-spacing: 0.1em;
  color: rgba(20, 22, 15, 0.55);
  animation-name: fadeUp;
  animation-timing-function: ease-out;
  animation-fill-mode: both;
}
.meta b { color: var(--ink); font-weight: 600; margin-right: 4px; letter-spacing: 0.14em; }

/* ---------------- 启动日志 ---------------- */
.log {
  position: absolute;
  left: 66px;
  bottom: 74px;
  z-index: 3;
  width: 330px;
  font-family: var(--mono);
  font-size: 10.5px;
  color: rgba(20, 22, 15, 0.68);
}
.log-head {
  font-size: 9.5px;
  letter-spacing: 0.24em;
  color: rgba(20, 22, 15, 0.4);
  padding-bottom: 7px;
  margin-bottom: 7px;
  border-bottom: 1px solid var(--line);
  animation-name: fadeIn;
  animation-timing-function: ease;
  animation-fill-mode: both;
}
.log-row {
  display: flex;
  align-items: baseline;
  gap: 7px;
  padding: 2.5px 0;
  animation-name: fadeUp;
  animation-timing-function: steps(4, end);
  animation-fill-mode: both;
}
.log-row .mk { color: var(--sig); }
.log-row .k { letter-spacing: 0.14em; color: var(--ink); }
.log-row .d {
  flex: 1;
  border-bottom: 1px dotted rgba(20, 22, 15, 0.28);
  transform: translateY(-3px);
}
.log-row .v { color: rgba(20, 22, 15, 0.55); }
.log-row .ok { color: var(--sig); letter-spacing: 0.1em; }

/* ---------------- 印章 ---------------- */
.stamp {
  position: absolute;
  right: 66px;
  bottom: 78px;
  z-index: 3;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 9px 16px;
  border: 2px solid var(--sig);
  color: var(--sig);
  font-family: var(--mono);
  animation-name: stampIn;
  animation-timing-function: cubic-bezier(0.2, 1.3, 0.4, 1);
  animation-fill-mode: both;
}
.stamp .s1 { font-size: 12px; font-weight: 700; letter-spacing: 0.24em; }
.stamp .s2 { font-size: 10px; letter-spacing: 0.32em; opacity: 0.85; }

/* ---------------- 扫描线 ---------------- */
.scan {
  position: absolute;
  left: 0;
  right: 0;
  top: 0;
  height: 2px;
  background: linear-gradient(90deg, transparent, var(--sig), transparent);
  animation-name: scanY;
  animation-timing-function: cubic-bezier(0.5, 0, 0.5, 1);
  animation-fill-mode: both;
}

/* ---------------- 底栏 ---------------- */
.foot {
  position: absolute;
  left: 66px;
  right: 66px;
  bottom: 44px;
  z-index: 4;
  display: flex;
  align-items: center;
  gap: 18px;
}
.foot-left {
  display: flex;
  align-items: center;
  gap: 8px;
  font-family: var(--mono);
  font-size: 10px;
  letter-spacing: 0.2em;
  color: rgba(20, 22, 15, 0.45);
  white-space: nowrap;
  animation-name: fadeIn;
  animation-timing-function: ease;
  animation-fill-mode: both;
}
.foot-left .sq { width: 5px; height: 5px; background: var(--ink); opacity: 0.4; }

.bar {
  position: relative;
  flex: 1;
  height: 1px;
  background: var(--line);
  max-width: 640px;
}
.bar-ticks {
  position: absolute;
  inset: -3px 0;
  background-image: repeating-linear-gradient(90deg, var(--line) 0 1px, transparent 1px 24px);
  opacity: 0.7;
}
.bar i {
  position: absolute;
  left: 0;
  top: -1px;
  height: 3px;
  width: 0;
  background: var(--sig);
  animation-name: barGrow;
  animation-timing-function: linear;
  animation-fill-mode: forwards;
}

.skip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  border: 1px solid rgba(20, 22, 15, 0.32);
  background: transparent;
  color: var(--ink);
  font-family: var(--mono);
  font-size: 10.5px;
  letter-spacing: 0.18em;
  padding: 6px 12px;
  cursor: pointer;
  transition: background 0.15s, color 0.15s, border-color 0.15s;
  white-space: nowrap;
  animation-name: fadeIn;
  animation-timing-function: ease;
  animation-fill-mode: both;
}
.skip em {
  font-style: normal;
  font-size: 9px;
  letter-spacing: 0.1em;
  border: 1px solid rgba(20, 22, 15, 0.28);
  padding: 0 4px;
  color: rgba(20, 22, 15, 0.5);
}
.skip:hover { background: var(--ink); color: var(--paper); border-color: var(--ink); }
.skip:hover em { color: rgba(236, 238, 233, 0.7); border-color: rgba(236, 238, 233, 0.4); }

/* 精简版 */
.short .reticle { width: 480px; height: 480px; }
.short .log { display: none; }

/* ---------------- keyframes ---------------- */
@keyframes cutIn {
  from { opacity: 0; }
  to { opacity: 1; }
}
@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}
@keyframes fadeUp {
  from { opacity: 0; transform: translateY(9px); }
  to { opacity: 1; transform: none; }
}
@keyframes gridIn {
  from { opacity: 0; }
  to { opacity: 1; }
}
@keyframes snap {
  0% { opacity: 0; transform: scale(0.2); }
  60% { opacity: 1; transform: scale(1.08); }
  100% { opacity: 1; transform: scale(1); }
}
@keyframes growX {
  from { transform: scaleX(0); }
  to { transform: scaleX(1); }
}
@keyframes growTo {
  from { width: 0; }
  to { width: 92px; }
}
@keyframes rise {
  from { transform: translateY(108%); }
  to { transform: translateY(0); }
}
@keyframes reticleIn {
  0% { opacity: 0; transform: scale(1.3) rotate(-7deg); }
  100% { opacity: 0.16; transform: scale(1) rotate(0); }
}
@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
@keyframes stampIn {
  0% { opacity: 0; transform: rotate(-3deg) scale(1.7); }
  70% { opacity: 1; transform: rotate(-3deg) scale(0.96); }
  100% { opacity: 1; transform: rotate(-3deg) scale(1); }
}
@keyframes scanY {
  0% { opacity: 0; transform: translateY(0); }
  10% { opacity: 0.8; }
  100% { opacity: 0; transform: translateY(100vh); }
}
@keyframes barGrow {
  from { width: 0; }
  to { width: 100%; }
}
@keyframes wipe {
  0% { transform: translateY(0); }
  100% { transform: translateY(-100%); }
}

@media (max-width: 900px) {
  .log { left: 34px; bottom: 66px; width: 260px; }
  .stamp { right: 34px; bottom: 70px; }
  .foot { left: 34px; right: 34px; bottom: 40px; }
  .foot-left { display: none; }
  .edge { display: none; }
  .ticks { left: 34px; right: 34px; }
  .meta { gap: 12px; font-size: 9.5px; }
  .reticle { width: 470px; height: 470px; }
}

@media (max-width: 640px) {
  .zh { font-size: 34px; letter-spacing: 0.06em; }
  .kicker { font-size: 9px; letter-spacing: 0.18em; }
  .kicker em { display: none; }
  .latin { font-size: 9px; letter-spacing: 0.22em; }
  .log { display: none; }
  .reticle { width: 330px; height: 330px; }
  .stamp { right: 24px; bottom: 64px; padding: 6px 10px; }
  .stamp .s1 { font-size: 9px; }
  .stamp .s2 { font-size: 8px; }
  .sub .line { display: none; }
}

@media (prefers-reduced-motion: reduce) {
  .spin, .spin-slow, .scan { animation: none; }
}
</style>
