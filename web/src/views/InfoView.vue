<template>
  <div class="info-view">
    <div class="card">
      <div class="card-header">
        <h2 class="card-title" v-t="'info.title'"></h2>
        <span class="info-updated">{{ snapshot ? formatTime(snapshot.at) : '—' }}</span>
      </div>

      <div class="info-cards">
        <div class="info-card">
          <div class="info-card-label" v-t="'info.node_process'"></div>
          <div class="info-card-value">{{ snapshot ? formatMemory(snapshot.node.rssBytes) : '—' }}</div>
          <div class="info-card-sub">
            <span v-t="'info.heap'"></span>
            {{ snapshot ? `${formatMemory(snapshot.node.heapUsedBytes)} / ${formatMemory(snapshot.node.heapTotalBytes)}` : '—' }}
          </div>
        </div>
        <div class="info-card">
          <div class="info-card-label" v-t="'info.browser'"></div>
          <div class="info-card-value">{{ snapshot ? formatMemory(snapshot.browser.memoryBytes) : '—' }}</div>
          <div class="info-card-sub">
            <span v-t="'info.processes'"></span>
            {{ snapshot ? String(snapshot.browser.processCount) : '—' }}
            <span class="info-dot" :class="{ on: snapshot?.browser.running }"></span>
            {{ snapshot ? (snapshot.browser.running ? t('info.running') : t('info.idle')) : '—' }}
          </div>
        </div>
        <div class="info-card">
          <div class="info-card-label" v-t="'info.system'"></div>
          <div class="info-card-value">{{ snapshot ? formatMemory(snapshot.system.usedBytes) : '—' }}</div>
          <div class="info-card-sub">
            <span v-t="'info.system_total'"></span>
            {{ snapshot ? formatMemory(snapshot.system.totalBytes) : '—' }}
          </div>
        </div>
      </div>

      <div class="info-chart-wrap">
        <div class="info-chart-head">
          <div>
            <div class="info-chart-title" v-t="'info.trend'"></div>
            <div class="info-chart-sub" v-t="'info.trend_sub'"></div>
          </div>
          <div class="info-chart-legend">
            <span class="legend-item"><i class="legend-swatch node"></i>{{ t('info.node_process') }}</span>
            <span class="legend-item"><i class="legend-swatch browser"></i>{{ t('info.browser') }}</span>
          </div>
        </div>
        <canvas ref="chartEl" class="info-chart"></canvas>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, nextTick } from 'vue';
import { t } from '../locales/index';

interface MemoryPoint { at: number; nodeRssBytes: number; browserBytes: number }
interface MemorySnapshot {
  at: number;
  node: { rssBytes: number; heapUsedBytes: number; heapTotalBytes: number; externalBytes: number };
  browser: { running: boolean; memoryBytes: number; processCount: number };
  system: { totalBytes: number; freeBytes: number; usedBytes: number };
  series: MemoryPoint[];
}

const snapshot = ref<MemorySnapshot | null>(null);
const chartEl = ref<HTMLCanvasElement | null>(null);
let timer: ReturnType<typeof setInterval> | null = null;

function formatMemory(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes >= 1073741824) return (bytes / 1073741824).toFixed(2) + ' GB';
  return Math.round(bytes / 1048576) + ' MB';
}

function formatTime(at: number): string {
  return new Date(at).toLocaleTimeString();
}

function drawChart(): void {
  const canvas = chartEl.value;
  const series = snapshot.value?.series ?? [];
  if (!canvas) return;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (width === 0 || height === 0) return;
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  // grid
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 1;
  for (const ratio of [0.25, 0.5, 0.75]) {
    const y = Math.round(height * ratio) + 0.5;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  if (series.length === 0) return;

  const nodeValues = series.map((p) => p.nodeRssBytes);
  const browserValues = series.map((p) => p.browserBytes);
  const max = Math.max(...nodeValues, ...browserValues, 1) * 1.15;
  const stepX = series.length > 1 ? width / (series.length - 1) : 0;
  const xAt = (i: number) => (series.length > 1 ? i * stepX : width);
  const yAt = (v: number) => height - (v / max) * height;

  const drawSeries = (values: number[], color: string) => {
    ctx.beginPath();
    values.forEach((v, i) => {
      if (i === 0) ctx.moveTo(xAt(i), yAt(v));
      else ctx.lineTo(xAt(i), yAt(v));
    });
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.lineJoin = 'round';
    ctx.stroke();
  };
  drawSeries(nodeValues, '#4d8bff');
  drawSeries(browserValues, '#4caf50');
}

async function load(): Promise<void> {
  try {
    const res = await fetch('/api/metrics');
    if (!res.ok) return;
    snapshot.value = await res.json();
    await nextTick();
    drawChart();
  } catch {
    // polling continues; one failed sample is fine
  }
}

onMounted(() => {
  void load();
  timer = setInterval(() => void load(), 2000);
});
onUnmounted(() => {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
});
</script>

<style>
.info-view { display:flex; flex-direction:column; gap:16px; }
.info-updated { font-size:12px; color:#95989e; font-variant-numeric:tabular-nums; }
.info-cards { display:grid; grid-template-columns:repeat(3, 1fr); gap:16px; margin-bottom:16px; }
@media (max-width: 768px) { .info-cards { grid-template-columns:1fr; } }
.info-card { background:rgba(149,152,186,0.06); border:1px solid #1e2226; border-radius:12px; padding:16px 18px; display:flex; flex-direction:column; gap:6px; }
.info-card-label { font-size:12px; color:#95989e; font-weight:500; }
.info-card-value { font-size:24px; font-weight:700; color:#fff; font-variant-numeric:tabular-nums; }
.info-card-sub { font-size:12px; color:#95989e; display:flex; align-items:center; gap:6px; }
.info-dot { width:7px; height:7px; border-radius:50%; background:#555; display:inline-block; }
.info-dot.on { background:#4caf50; }
.info-chart-wrap { border-top:1px solid #1e2226; padding-top:14px; }
.info-chart-head { display:flex; justify-content:space-between; align-items:flex-start; gap:12px; margin-bottom:10px; }
.info-chart-title { font-size:13px; font-weight:600; color:#fff; }
.info-chart-sub { font-size:11px; color:#95989e; margin-top:2px; }
.info-chart-legend { display:flex; gap:12px; font-size:11px; color:#95989e; align-items:center; }
.legend-item { display:inline-flex; align-items:center; gap:5px; }
.legend-swatch { width:10px; height:3px; border-radius:2px; display:inline-block; }
.legend-swatch.node { background:#4d8bff; }
.legend-swatch.browser { background:#4caf50; }
.info-chart { display:block; width:100%; height:160px; }
</style>
