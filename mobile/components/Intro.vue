<template>
  <view class="ef" :class="{ leaving, short }" @touchstart="onTouchStart" @touchend="onTouchEnd">
    <!-- 纸面 / 网格 -->
    <view class="paper">
      <view class="grid" :style="anim(0, 0.35)"></view>
      <view class="glow"></view>
      <view class="cross c1" :style="anim(0.34, 0.2)"></view>
      <view class="cross c2" :style="anim(0.4, 0.2)"></view>
      <view class="cross c3" :style="anim(0.46, 0.2)"></view>
    </view>

    <!-- 校准环 -->
    <view class="reticle" :style="anim(0.08, 0.34)">
      <svg viewBox="0 0 400 400" fill="none" xmlns="http://www.w3.org/2000/svg">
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
        <g stroke="currentColor" stroke-width="1.8" stroke-linecap="square">
          <path d="M200 128v144" />
          <path d="M138 164l124 72" />
          <path d="M262 164l-124 72" />
          <path d="M186 152l14 10 14-10" stroke-width="1.2" />
          <path d="M186 248l14-10 14 10" stroke-width="1.2" />
        </g>
        <rect x="195.5" y="195.5" width="9" height="9" fill="currentColor" />
      </svg>
    </view>

    <!-- HUD 边框 -->
    <view class="hud">
      <view class="corner tl" :style="anim(0.05, 0.12)"></view>
      <view class="corner tr" :style="anim(0.05, 0.12)"></view>
      <view class="corner bl" :style="anim(0.07, 0.12)"></view>
      <view class="corner br" :style="anim(0.07, 0.12)"></view>

      <view class="rule top" :style="anim(0.02, 0.14)"></view>
      <view class="rule bottom" :style="anim(0.03, 0.14)"></view>

      <view class="ticks" :style="anim(0.06, 0.16)">
        <text v-for="n in NUMBERS" :key="n" class="tk">{{ n }}</text>
      </view>

      <view class="edge left" :style="anim(0.1, 0.16)">
        <text>LYANXU / RELAY NODE</text>
        <text class="sig">001</text>
      </view>
      <view class="edge right" :style="anim(0.12, 0.16)">
        <text>MOBILE CONSOLE</text>
        <text class="sig">{{ ver }}</text>
      </view>
    </view>

    <!-- 主视觉 -->
    <view class="stage">
      <view class="kicker" :style="anim(0.2, 0.12)">
        <view class="sq"></view>
        <text>STATION MASTER</text>
        <text class="kicker-em">// {{ String(count).padStart(3, '0') }}</text>
      </view>

      <view class="zh">
        <view class="mask">
          <text class="tx" :style="anim(0.25, 0.17)">{{ ZH }}</text>
        </view>
      </view>

      <view class="sub">
        <view class="line" :style="anim(0.32, 0.16)"></view>
        <text class="latin">
          <text v-for="(c, i) in LATIN" :key="i" class="lc" :style="anim(0.38 + i * 0.008, 0.06)">{{
            c === ' ' ? ' ' : c
          }}</text>
        </text>
        <view class="line r" :style="anim(0.32, 0.16)"></view>
      </view>

      <view class="meta" :style="anim(0.46, 0.12)">
        <text><text class="mk">NODE</text> 001</text>
        <text><text class="mk">API</text> {{ String(count).padStart(3, '0') }}</text>
        <text><text class="mk">TZ</text> +08</text>
      </view>
    </view>

    <!-- 启动日志 -->
    <view v-if="!short" class="log">
      <view class="log-head" :style="anim(0.5, 0.08)">BOOT SEQUENCE / 启动序列</view>
      <view v-for="(l, i) in BOOT_LOG" :key="l[0]" class="log-row" :style="anim(0.54 + i * 0.032, 0.08)">
        <text class="mk2">▸</text>
        <text class="k">{{ l[0] }}</text>
        <view class="d"></view>
        <text class="v">{{ l[1] }}</text>
        <text class="ok">{{ l[2] }}</text>
      </view>
    </view>

    <!-- 就绪印章 -->
    <view class="stamp" :style="anim(0.8, 0.12)">
      <text class="s1">SYSTEM READY</text>
      <text class="s2">系统就绪</text>
    </view>

    <!-- 扫描线 -->
    <view class="scan" :style="anim(0.84, 0.12)"></view>

    <!-- 底栏 -->
    <view class="foot">
      <view class="foot-left" :style="anim(0.14, 0.12)">
        <view class="sq"></view>
        <text>FACILITY 001</text>
      </view>
      <view class="bar">
        <view class="bar-ticks"></view>
        <view class="bar-run" :style="{ animationDuration: total + 'ms' }"></view>
      </view>
      <view class="skip" :style="anim(0.05, 0.1)" @click.stop="skip">
        <text>跳过</text>
        <text class="skip-en">SKIP</text>
      </view>
    </view>
  </view>
</template>

<script setup>
/**
 * 移动端开场动画 · 与网页端 web/src/components/Intro.vue 同款编排
 *
 * 差异化：
 *   - 尺寸全部用 rpx，适配手机竖屏
 *   - 首次 15s（带启动日志），之后 2.6s（精简版），均可跳过
 *   - 跳过方式：点右上/底栏按钮，或双指触摸 / 长按 1.2s
 *
 * 所有时间点按 total 百分比推导，同一套 keyframes 适配长短两版。
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = defineProps({
  total: { type: Number, default: 15000 },
  short: { type: Boolean, default: false },
  ver: { type: String, default: '1.0.0' },
})
const emit = defineEmits(['done'])

const ms = (f) => `${Math.round(props.total * f)}ms`
const anim = (start, dur) => ({
  animationDelay: ms(start),
  animationDuration: ms(dur),
  animationFillMode: 'both',
})

const ZH = '澜枢 · 涟雪云'
const LATIN = 'LYANXU LYANXUE'
const NUMBERS = computed(() => Array.from({ length: 9 }, (_, i) => String(i * 125).padStart(4, '0')))

const BOOT_LOG = [
  ['INIT', 'core/runtime', 'OK'],
  ['LOAD', 'api/* · 39', 'OK'],
  ['BIND', 'appid/relay_n1', 'OK'],
  ['AUTH', 'bearer · hmac', 'OK'],
  ['SYNC', 'stats · tz +08', 'OK'],
]

/* 接口计数 0 → 39 */
const count = ref(0)
let timer = 0
let tRun = 0

/* 退出 */
const leaving = ref(false)
let tClose = 0
let tDone = 0

function skip() {
  if (leaving.value) return
  leaving.value = true
  clearTimeout(tClose)
  tDone = setTimeout(() => emit('done'), 520)
}

/* 长按跳过（移动端没有 ESC，用长按兜底） */
let holdStart = 0
function onTouchStart() {
  holdStart = Date.now()
}
function onTouchEnd() {
  if (holdStart && Date.now() - holdStart > 900) skip()
  holdStart = 0
}

function runCount() {
  const from = 0
  const to = 39
  const step = props.total * 0.012
  let n = from
  timer = setInterval(() => {
    n += 1
    count.value = Math.min(to, n)
    if (n >= to) clearInterval(timer)
  }, Math.max(24, step))
}

/**
 * 按当前 total 重新排一次定时器。
 * 父组件可能在挂载之后才把 total 从 15000 改成 2600（启动页在 onLoad 里判首次），
 * 所以不能只在 onMounted 时读一次快照，必须跟着 total 走。
 */
function schedule() {
  clearTimeout(tClose)
  clearTimeout(tRun)
  clearInterval(timer)
  count.value = 0
  tClose = setTimeout(skip, props.total)
  tRun = setTimeout(runCount, props.total * 0.42)
}

onMounted(schedule)

watch(() => props.total, schedule)

onBeforeUnmount(() => {
  clearTimeout(tClose)
  clearTimeout(tDone)
  clearTimeout(tRun)
  clearInterval(timer)
})
</script>

<style scoped>
.ef {
  --paper: #f2f4fa;
  --ink: #131a30;
  --line: rgba(19, 26, 48, 0.18);
  --line-soft: rgba(19, 26, 48, 0.1);
  --sig: #0eb58a;

  position: fixed;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  /* 宽屏自适应：随页面限宽居中 */
  margin: 0 auto;
  max-width: 480px;
  z-index: 9999;
  overflow: hidden;
  background: var(--paper);
  color: var(--ink);
  display: flex;
  align-items: center;
  justify-content: center;
  animation: cutIn 200ms steps(2, end) both;
}

.ef.leaving {
  animation: wipe 520ms cubic-bezier(0.76, 0, 0.24, 1) forwards;
}

/* ---------------- 纸面 ---------------- */
.paper {
  position: absolute;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
}

.grid {
  position: absolute;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  background-image: linear-gradient(var(--line-soft) 1rpx, transparent 1rpx),
    linear-gradient(90deg, var(--line-soft) 1rpx, transparent 1rpx);
  background-size: 96rpx 96rpx;
  animation-name: fadeIn;
  animation-timing-function: ease-out;
  animation-fill-mode: both;
}

.glow {
  position: absolute;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  background: radial-gradient(ellipse 62% 58% at 50% 48%, rgba(255, 255, 255, 0.92) 0%, rgba(242, 244, 250, 0) 72%);
}

.cross {
  position: absolute;
  width: 26rpx;
  height: 26rpx;
  animation-name: fadeIn;
  animation-timing-function: ease;
  animation-fill-mode: both;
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
  top: 12rpx;
  height: 1rpx;
}

.cross::after {
  top: 0;
  bottom: 0;
  left: 12rpx;
  width: 1rpx;
}

.c1 {
  left: 12%;
  top: 22%;
}

.c2 {
  right: 14%;
  bottom: 26%;
}

.c3 {
  left: 22%;
  bottom: 18%;
}

/* ---------------- 校准环 ---------------- */
.reticle {
  position: absolute;
  width: 620rpx;
  height: 620rpx;
  color: var(--ink);
  animation-name: reticleIn;
  animation-timing-function: cubic-bezier(0.2, 0.8, 0.2, 1);
  animation-fill-mode: both;
}

.reticle svg {
  width: 100%;
  height: 100%;
  display: block;
}

.spin {
  transform-origin: 200px 200px;
  animation: spin 46s linear infinite;
}

.spin-slow {
  transform-origin: 200px 200px;
  animation: spin 90s linear infinite reverse;
}

/* ---------------- HUD ---------------- */
.hud {
  position: absolute;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  pointer-events: none;
}

.corner {
  position: absolute;
  width: 56rpx;
  height: 56rpx;
  border: 2rpx solid var(--ink);
  animation-name: snap;
  animation-timing-function: cubic-bezier(0.2, 1.4, 0.4, 1);
  animation-fill-mode: both;
}

.corner.tl {
  top: 36rpx;
  left: 36rpx;
  border-right: 0;
  border-bottom: 0;
  transform-origin: left top;
}

.corner.tr {
  top: 36rpx;
  right: 36rpx;
  border-left: 0;
  border-bottom: 0;
  transform-origin: right top;
}

.corner.bl {
  bottom: 36rpx;
  left: 36rpx;
  border-right: 0;
  border-top: 0;
  transform-origin: left bottom;
}

.corner.br {
  bottom: 36rpx;
  right: 36rpx;
  border-left: 0;
  border-top: 0;
  transform-origin: right bottom;
}

.rule {
  position: absolute;
  left: 130rpx;
  right: 130rpx;
  height: 1rpx;
  background: var(--line);
  transform-origin: left center;
  animation-name: growX;
  animation-timing-function: cubic-bezier(0.6, 0, 0.2, 1);
  animation-fill-mode: both;
}

.rule.top {
  top: 66rpx;
}

.rule.bottom {
  bottom: 66rpx;
}

.ticks {
  position: absolute;
  top: 32rpx;
  left: 130rpx;
  right: 130rpx;
  display: flex;
  justify-content: space-between;
  animation-name: fadeIn;
  animation-timing-function: ease;
  animation-fill-mode: both;
}

.tk {
  font-family: 'SF Mono', 'JetBrains Mono', Menlo, Consolas, monospace;
  font-size: 16rpx;
  letter-spacing: 1rpx;
  color: rgba(19, 26, 48, 0.42);
}

.edge {
  position: absolute;
  top: 50%;
  margin-top: -140rpx;
  width: 20rpx;
  display: flex;
  flex-direction: column;
  gap: 16rpx;
  animation-name: fadeIn;
  animation-timing-function: ease;
  animation-fill-mode: both;
}

.edge text {
  font-family: 'SF Mono', 'JetBrains Mono', Menlo, Consolas, monospace;
  font-size: 17rpx;
  letter-spacing: 3rpx;
  color: rgba(19, 26, 48, 0.42);
  writing-mode: vertical-rl;
  white-space: nowrap;
}

.edge .sig {
  color: var(--sig);
  font-weight: 600;
}

.edge.left {
  left: 44rpx;
}

.edge.right {
  right: 44rpx;
  transform: rotate(180deg);
}

/* ---------------- 主视觉 ---------------- */
.stage {
  position: relative;
  z-index: 3;
  width: 100%;
  text-align: center;
  padding: 0 40rpx;
  margin-top: -40rpx;
}

.kicker {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 14rpx;
  animation-name: fadeUp;
  animation-timing-function: ease-out;
  animation-fill-mode: both;
}

.kicker text {
  font-family: 'SF Mono', 'JetBrains Mono', Menlo, Consolas, monospace;
  font-size: 19rpx;
  letter-spacing: 4rpx;
  color: rgba(19, 26, 48, 0.62);
}

.kicker .sq {
  width: 10rpx;
  height: 10rpx;
  background: var(--sig);
}

.kicker .kicker-em {
  color: rgba(19, 26, 48, 0.34);
  letter-spacing: 2rpx;
}

.zh {
  margin-top: 34rpx;
}

.zh .mask {
  display: block;
  overflow: hidden;
  padding-bottom: 8rpx;
}

.zh .tx {
  display: block;
  font-size: 72rpx;
  font-weight: 800;
  letter-spacing: 6rpx;
  text-indent: 6rpx;
  line-height: 1.16;
  color: var(--ink);
  animation-name: rise;
  animation-timing-function: cubic-bezier(0.76, 0, 0.24, 1);
  animation-fill-mode: both;
}

.sub {
  margin-top: 26rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 18rpx;
}

.sub .line {
  height: 1rpx;
  background: var(--line);
  animation-name: growTo;
  animation-timing-function: cubic-bezier(0.6, 0, 0.2, 1);
  animation-fill-mode: both;
}

.latin {
  white-space: pre;
  font-family: 'SF Mono', 'JetBrains Mono', Menlo, Consolas, monospace;
  font-size: 19rpx;
  letter-spacing: 5rpx;
  color: rgba(19, 26, 48, 0.6);
}

.lc {
  animation-name: fadeIn;
  animation-timing-function: ease;
  animation-fill-mode: both;
}

.meta {
  margin-top: 38rpx;
  display: flex;
  justify-content: center;
  gap: 30rpx;
  animation-name: fadeUp;
  animation-timing-function: ease-out;
  animation-fill-mode: both;
}

.meta text {
  font-family: 'SF Mono', 'JetBrains Mono', Menlo, Consolas, monospace;
  font-size: 18rpx;
  letter-spacing: 1rpx;
  color: rgba(19, 26, 48, 0.55);
}

.meta .mk {
  color: var(--ink);
  font-weight: 600;
  margin-right: 6rpx;
}

/* ---------------- 启动日志 ---------------- */
.log {
  position: absolute;
  left: 130rpx;
  bottom: 210rpx;
  z-index: 3;
  width: 440rpx;
}

.log-head {
  font-family: 'SF Mono', 'JetBrains Mono', Menlo, Consolas, monospace;
  font-size: 17rpx;
  letter-spacing: 3rpx;
  color: rgba(19, 26, 48, 0.4);
  padding-bottom: 12rpx;
  margin-bottom: 12rpx;
  border-bottom: 1rpx solid var(--line);
  animation-name: fadeIn;
  animation-timing-function: ease;
  animation-fill-mode: both;
}

.log-row {
  display: flex;
  align-items: center;
  gap: 10rpx;
  padding: 5rpx 0;
  animation-name: fadeUp;
  animation-timing-function: steps(4, end);
  animation-fill-mode: both;
}

.log-row text {
  font-family: 'SF Mono', 'JetBrains Mono', Menlo, Consolas, monospace;
  font-size: 18rpx;
  white-space: nowrap;
}

.log-row .mk2 {
  color: var(--sig);
}

.log-row .k {
  letter-spacing: 2rpx;
  color: var(--ink);
}

.log-row .d {
  flex: 1;
  height: 1rpx;
  border-bottom: 1rpx dotted rgba(19, 26, 48, 0.28);
}

.log-row .v {
  color: rgba(19, 26, 48, 0.55);
}

.log-row .ok {
  color: var(--sig);
  letter-spacing: 1rpx;
}

/* ---------------- 印章 ---------------- */
.stamp {
  position: absolute;
  right: 130rpx;
  bottom: 230rpx;
  z-index: 3;
  display: flex;
  flex-direction: column;
  gap: 4rpx;
  padding: 14rpx 24rpx;
  border: 3rpx solid var(--sig);
  animation-name: stampIn;
  animation-timing-function: cubic-bezier(0.2, 1.3, 0.4, 1);
  animation-fill-mode: both;
}

.stamp text {
  color: var(--sig);
  font-family: 'SF Mono', 'JetBrains Mono', Menlo, Consolas, monospace;
}

.stamp .s1 {
  font-size: 21rpx;
  font-weight: 700;
  letter-spacing: 4rpx;
}

.stamp .s2 {
  font-size: 18rpx;
  letter-spacing: 6rpx;
  opacity: 0.85;
}

/* ---------------- 扫描线 ---------------- */
.scan {
  position: absolute;
  left: 0;
  right: 0;
  top: 0;
  height: 3rpx;
  background: linear-gradient(90deg, transparent, var(--sig), transparent);
  animation-name: scanY;
  animation-timing-function: cubic-bezier(0.5, 0, 0.5, 1);
  animation-fill-mode: both;
}

/* ---------------- 底栏 ---------------- */
.foot {
  position: absolute;
  left: 130rpx;
  right: 130rpx;
  bottom: 96rpx;
  z-index: 4;
  display: flex;
  align-items: center;
  gap: 24rpx;
}

.foot-left {
  display: flex;
  align-items: center;
  gap: 12rpx;
  animation-name: fadeIn;
  animation-timing-function: ease;
  animation-fill-mode: both;
}

.foot-left .sq {
  width: 10rpx;
  height: 10rpx;
  background: var(--ink);
  opacity: 0.4;
}

.foot-left text {
  font-family: 'SF Mono', 'JetBrains Mono', Menlo, Consolas, monospace;
  font-size: 17rpx;
  letter-spacing: 3rpx;
  color: rgba(19, 26, 48, 0.45);
  white-space: nowrap;
}

.bar {
  position: relative;
  flex: 1;
  height: 1rpx;
  background: var(--line);
}

.bar-ticks {
  position: absolute;
  left: 0;
  right: 0;
  top: -6rpx;
  bottom: -6rpx;
  background-image: repeating-linear-gradient(90deg, var(--line) 0 1rpx, transparent 1rpx 40rpx);
  opacity: 0.7;
}

.bar-run {
  position: absolute;
  left: 0;
  top: -2rpx;
  height: 5rpx;
  width: 0;
  background: var(--sig);
  animation-name: barGrow;
  animation-timing-function: linear;
  animation-fill-mode: forwards;
}

.skip {
  display: flex;
  align-items: center;
  gap: 12rpx;
  border: 1rpx solid rgba(19, 26, 48, 0.32);
  padding: 10rpx 20rpx;
  white-space: nowrap;
  animation-name: fadeIn;
  animation-timing-function: ease;
  animation-fill-mode: both;
}

.skip text {
  color: var(--ink);
  font-family: 'SF Mono', 'JetBrains Mono', Menlo, Consolas, monospace;
  font-size: 19rpx;
  letter-spacing: 2rpx;
}

.skip .skip-en {
  font-size: 16rpx;
  color: rgba(19, 26, 48, 0.5);
}

/* 精简版：隐藏日志、缩小校准环 */
.short .reticle {
  width: 480rpx;
  height: 480rpx;
}

.short .log {
  display: none;
}

.short .stamp {
  bottom: 200rpx;
}

/* ---------------- keyframes ---------------- */
@keyframes cutIn {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

@keyframes fadeIn {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

@keyframes fadeUp {
  from {
    opacity: 0;
    transform: translateY(16rpx);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes snap {
  0% {
    opacity: 0;
    transform: scale(0.2);
  }
  60% {
    opacity: 1;
    transform: scale(1.08);
  }
  100% {
    opacity: 1;
    transform: scale(1);
  }
}

@keyframes growX {
  from {
    transform: scaleX(0);
  }
  to {
    transform: scaleX(1);
  }
}

@keyframes growTo {
  from {
    width: 0;
  }
  to {
    width: 90rpx;
  }
}

@keyframes rise {
  from {
    transform: translateY(110%);
  }
  to {
    transform: translateY(0);
  }
}

@keyframes reticleIn {
  0% {
    opacity: 0;
    transform: scale(1.3) rotate(-7deg);
  }
  100% {
    opacity: 0.16;
    transform: scale(1) rotate(0);
  }
}

@keyframes spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

@keyframes stampIn {
  0% {
    opacity: 0;
    transform: rotate(-3deg) scale(1.7);
  }
  70% {
    opacity: 1;
    transform: rotate(-3deg) scale(0.96);
  }
  100% {
    opacity: 1;
    transform: rotate(-3deg) scale(1);
  }
}

@keyframes scanY {
  0% {
    opacity: 0;
    transform: translateY(0);
  }
  10% {
    opacity: 0.8;
  }
  100% {
    opacity: 0;
    transform: translateY(100vh);
  }
}

@keyframes barGrow {
  from {
    width: 0;
  }
  to {
    width: 100%;
  }
}

@keyframes wipe {
  0% {
    transform: translateY(0);
  }
  100% {
    transform: translateY(-100%);
  }
}
</style>
