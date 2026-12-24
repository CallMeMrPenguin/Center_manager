import { ChartSessionItem } from '../types';
import { trunc1Dec } from '../../../utils';

export type ChartGranularity = 'auto' | 'session' | 'week' | 'month';
export type ResolvedGranularity = 'session' | 'week' | 'month';
export type ChartSeriesKey = 'check1' | 'check2' | 'homework' | 'mockTest';

export interface AggregatedChartItem extends ChartSessionItem {
  sampleCount: number;
}

export function resolveEffectiveGranularity(
  granularity: ChartGranularity,
  rawCount: number
): ResolvedGranularity {
  if (granularity !== 'auto') return granularity;
  if (rawCount > 80) return 'month';
  if (rawCount > 24) return 'week';
  return 'session';
}

function parseIsoDate(dateStr: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr || '');
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}

function fmtShortDay(d: Date): string {
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}`;
}

function getIsoWeekMonday(d: Date): Date {
  const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const day = copy.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + diff);
  return copy;
}

function avgPositive(vals: number[]): number {
  const valid = vals.filter((v) => v > 0);
  if (valid.length === 0) return 0;
  return trunc1Dec(valid.reduce((a, b) => a + b, 0) / valid.length);
}

export function aggregateChartSessions(
  data: ChartSessionItem[],
  mode: ResolvedGranularity
): AggregatedChartItem[] {
  if (!data || data.length === 0) return [];
  if (mode === 'session') {
    return data.map((d) => ({ ...d, sampleCount: 1 }));
  }

  const buckets = new Map<
    string,
    {
      sortKey: string;
      sessionName: string;
      fullDate: string;
      c1: number[];
      c2: number[];
      hw: number[];
      mt: number[];
      ov: number[];
      count: number;
    }
  >();

  data.forEach((item, idx) => {
    const dt = parseIsoDate(item.fullDate);
    let key: string;
    let sessionName: string;
    let fullDate: string;

    if (!dt) {
      key = `raw_${idx}`;
      sessionName = item.sessionName;
      fullDate = item.fullDate;
    } else if (mode === 'week') {
      const mon = getIsoWeekMonday(dt);
      const sun = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + 6);
      key = `${mon.getFullYear()}-${String(mon.getMonth() + 1).padStart(2, '0')}-${String(mon.getDate()).padStart(2, '0')}`;
      sessionName = fmtShortDay(mon);
      fullDate = `${fmtShortDay(mon)} - ${fmtShortDay(sun)}/${String(sun.getFullYear()).slice(-2)}`;
    } else {
      const y = dt.getFullYear();
      const m = dt.getMonth() + 1;
      key = `${y}-${String(m).padStart(2, '0')}`;
      sessionName = `T${m}/${String(y).slice(-2)}`;
      fullDate = `Tháng ${m}/${y}`;
    }

    let b = buckets.get(key);
    if (!b) {
      b = {
        sortKey: key,
        sessionName,
        fullDate,
        c1: [],
        c2: [],
        hw: [],
        mt: [],
        ov: [],
        count: 0,
      };
      buckets.set(key, b);
    }
    if (item.check1 > 0) b.c1.push(item.check1);
    if (item.check2 > 0) b.c2.push(item.check2);
    if (item.homework > 0) b.hw.push(item.homework);
    if ((item.mockTest || 0) > 0) b.mt.push(item.mockTest || 0);
    if (item.overall > 0) b.ov.push(item.overall);
    b.count += 1;
  });

  return Array.from(buckets.values())
    .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
    .map((b) => ({
      sessionName: b.sessionName,
      fullDate: b.count > 1 ? `${b.fullDate} (${b.count} buổi)` : b.fullDate,
      check1: avgPositive(b.c1),
      check2: avgPositive(b.c2),
      homework: avgPositive(b.hw),
      mockTest: avgPositive(b.mt),
      overall: avgPositive(b.ov),
      sampleCount: b.count,
    }));
}

export function computeFittedLookup(data: AggregatedChartItem[]) {
  const alpha = 0.5;
  const calc = (vals: number[]): (number | null)[] => {
    const out: (number | null)[] = [];
    let ema: number | null = null;
    for (const v of vals) {
      if (v > 0) {
        ema = ema === null ? v : alpha * v + (1 - alpha) * ema;
        out.push(trunc1Dec(Math.min(10, Math.max(0, ema))));
      } else {
        out.push(null);
      }
    }
    return out;
  };
  return {
    c1: calc(data.map((d) => d.check1)),
    c2: calc(data.map((d) => d.check2)),
    hw: calc(data.map((d) => d.homework)),
    mt: calc(data.map((d) => d.mockTest || 0)),
  };
}

/**
 * Fritsch-Carlson monotone cubic Hermite spline.
 * Produces smooth curves that strictly preserve local monotonicity (zero overshoot past [0, 10]).
 */
export function buildMonotoneCubicPath(pts: { x: number; y: number }[]): string {
  const n = pts.length;
  if (n === 0) return '';
  if (n === 1) return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  if (n === 2) {
    return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)} L ${pts[1].x.toFixed(1)} ${pts[1].y.toFixed(1)}`;
  }

  const dx: number[] = new Array(n - 1);
  const dy: number[] = new Array(n - 1);
  const slopes: number[] = new Array(n - 1);

  for (let i = 0; i < n - 1; i++) {
    dx[i] = Math.max(0.001, pts[i + 1].x - pts[i].x);
    dy[i] = pts[i + 1].y - pts[i].y;
    slopes[i] = dy[i] / dx[i];
  }

  const m: number[] = new Array(n);
  m[0] = slopes[0];
  m[n - 1] = slopes[n - 2];

  for (let i = 1; i < n - 1; i++) {
    if (slopes[i - 1] * slopes[i] <= 0) {
      m[i] = 0;
    } else {
      const w1 = dx[i - 1] + 2 * dx[i];
      const w2 = 2 * dx[i - 1] + dx[i];
      m[i] = (w1 + w2) / (w1 / slopes[i - 1] + w2 / slopes[i]);
    }
  }

  for (let i = 0; i < n - 1; i++) {
    if (slopes[i] === 0) {
      m[i] = 0;
      m[i + 1] = 0;
    } else {
      const alpha = m[i] / slopes[i];
      const beta = m[i + 1] / slopes[i];
      const dist = Math.hypot(alpha, beta);
      if (dist > 3) {
        const tau = 3 / dist;
        m[i] = tau * alpha * slopes[i];
        m[i + 1] = tau * beta * slopes[i];
      }
    }
  }

  let path = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    const cp1x = pts[i].x + h;
    const cp1y = pts[i].y + h * m[i];
    const cp2x = pts[i + 1].x - h;
    const cp2y = pts[i + 1].y - h * m[i + 1];
    path += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${pts[i + 1].x.toFixed(1)} ${pts[i + 1].y.toFixed(1)}`;
  }
  return path;
}

export function buildMonotoneAreaPath(pts: { x: number; y: number }[], bottomY: number): string {
  if (pts.length < 2) return '';
  const line = buildMonotoneCubicPath(pts);
  const firstX = pts[0].x.toFixed(1);
  const lastX = pts[pts.length - 1].x.toFixed(1);
  return `${line} L ${lastX} ${bottomY.toFixed(1)} L ${firstX} ${bottomY.toFixed(1)} Z`;
}

export function computeChartYBounds(
  data: AggregatedChartItem[],
  visibleSeries: Record<ChartSeriesKey, boolean>
) {
  let min = 10;
  let max = 0;
  data.forEach((d) => {
    const vals: number[] = [];
    if (visibleSeries.check1) vals.push(d.check1);
    if (visibleSeries.check2) vals.push(d.check2);
    if (visibleSeries.homework) vals.push(d.homework);
    if (visibleSeries.mockTest) vals.push(d.mockTest || 0);
    vals.forEach((v) => {
      if (v > 0) {
        if (v < min) min = v;
        if (v > max) max = v;
      }
    });
  });
  if (min > max) { min = 0; max = 10; }
  const minY = Math.max(0, Math.floor(min) - 1);
  const maxY = Math.min(10, Math.ceil(max) + 1);
  const ticks: number[] = [];
  const step = maxY - minY <= 5 ? 1 : 2;
  for (let y = minY; y <= maxY; y += step) ticks.push(y);
  if (ticks[ticks.length - 1] !== maxY) ticks.push(maxY);
  return { minY, maxY, ticks };
}

export interface ForecastMarker {
  id: string;
  score: number;
  startX: number;
  startY: number;
  rawY: number;
  color: string;
  forecastX: number;
  labelY: number;
}

export function buildForecastMarkers(params: {
  showForecast: boolean;
  total: number;
  engine: any;
  chartWidth: number;
  paddingRight: number;
  getSvgX: (index: number, total: number) => number;
  getSvgY: (val: number) => number;
  visibleSeries: Record<ChartSeriesKey, boolean>;
  seriesPoints: Record<ChartSeriesKey, { x: number; y: number }[]>;
  colors: { c1: string; c2: string; hw: string; mt?: string };
}): ForecastMarker[] {
  const { showForecast, total, engine, chartWidth, paddingRight, getSvgX, getSvgY, visibleSeries, seriesPoints, colors } = params;
  if (!showForecast || total === 0 || !engine) return [];
  const lastX = getSvgX(total - 1, total);
  const forecastX = Math.min(chartWidth - 42, lastX + Math.min(48, Math.max(28, paddingRight - 46)));

  const list: Omit<ForecastMarker, 'forecastX' | 'labelY'>[] = [];
  if (visibleSeries.check1 && seriesPoints.check1.length > 0 && (engine.pred_c1 || 0) > 0) {
    const last = seriesPoints.check1[seriesPoints.check1.length - 1];
    list.push({ id: 'c1', score: engine.pred_c1, startX: last.x, startY: last.y, rawY: getSvgY(engine.pred_c1), color: colors.c1 });
  }
  if (visibleSeries.check2 && seriesPoints.check2.length > 0 && (engine.pred_c2 || 0) > 0) {
    const last = seriesPoints.check2[seriesPoints.check2.length - 1];
    list.push({ id: 'c2', score: engine.pred_c2, startX: last.x, startY: last.y, rawY: getSvgY(engine.pred_c2), color: colors.c2 });
  }
  if (visibleSeries.homework && seriesPoints.homework.length > 0 && (engine.pred_hw || 0) > 0) {
    const last = seriesPoints.homework[seriesPoints.homework.length - 1];
    list.push({ id: 'hw', score: engine.pred_hw, startX: last.x, startY: last.y, rawY: getSvgY(engine.pred_hw), color: colors.hw });
  }
  const predMt = Number(engine.pred_mt ?? engine.pred_mock_test ?? 0);
  if (visibleSeries.mockTest && seriesPoints.mockTest.length > 0 && predMt > 0) {
    const last = seriesPoints.mockTest[seriesPoints.mockTest.length - 1];
    list.push({ id: 'mt', score: predMt, startX: last.x, startY: last.y, rawY: getSvgY(predMt), color: colors.mt || '#d97706' });
  }

  const sorted = [...list].sort((a, b) => a.rawY - b.rawY);
  let prevY = -999;
  return sorted.map((item) => {
    let labelY = item.rawY;
    if (labelY - prevY < 16) labelY = prevY + 16;
    prevY = labelY;
    return { ...item, forecastX, labelY };
  });
}
