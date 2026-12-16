import { describe, it, expect } from 'vitest';
import {
  resolveEffectiveGranularity,
  aggregateChartSessions,
  buildMonotoneCubicPath,
  computeChartYBounds,
} from '../pages/reports/utils/chartDataUtils';
import { ChartSessionItem } from '../pages/reports/types';

function makeSessions(count: number): ChartSessionItem[] {
  const out: ChartSessionItem[] = [];
  const start = new Date(2026, 0, 5); // Monday 2026-01-05
  for (let i = 0; i < count; i++) {
    const dt = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i * 2);
    const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    out.push({
      sessionName: `${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')}`,
      fullDate: iso,
      check1: 6 + (i % 4),
      check2: 7 + (i % 3),
      homework: 8.5,
      mockTest: i % 5 === 0 ? 7.8 : 0,
      overall: 7.4,
    });
  }
  return out;
}

describe('chartDataUtils: adaptive granularity and monotone spline', () => {
  it('auto-selects session/week/month granularity based on point count', () => {
    expect(resolveEffectiveGranularity('auto', 12)).toBe('session');
    expect(resolveEffectiveGranularity('auto', 24)).toBe('session');
    expect(resolveEffectiveGranularity('auto', 40)).toBe('week');
    expect(resolveEffectiveGranularity('auto', 120)).toBe('month');
    expect(resolveEffectiveGranularity('session', 120)).toBe('session');
  });

  it('aggregates large session ranges cleanly into weekly and monthly buckets without rounding up', () => {
    const raw = makeSessions(90);
    const weekly = aggregateChartSessions(raw, 'week');
    const monthly = aggregateChartSessions(raw, 'month');

    expect(weekly.length).toBeLessThan(raw.length);
    expect(monthly.length).toBeLessThan(weekly.length);
    expect(monthly.length).toBeGreaterThanOrEqual(5);
    expect(weekly.every((w) => w.check1 >= 0 && w.check1 <= 10)).toBe(true);
    expect(monthly.every((m) => m.sampleCount >= 1)).toBe(true);
  });

  it('produces valid SVG monotone cubic path without NaN', () => {
    const path = buildMonotoneCubicPath([
      { x: 10, y: 100 },
      { x: 40, y: 20 },
      { x: 70, y: 95 },
      { x: 100, y: 25 },
    ]);
    expect(path.startsWith('M 10.0 100.0')).toBe(true);
    expect(path).not.toContain('NaN');
    expect(path).toContain('C ');
  });

  it('computes clean Y bounds strictly inside [0, 10]', () => {
    const raw = makeSessions(10);
    const agg = aggregateChartSessions(raw, 'session');
    const bounds = computeChartYBounds(agg, { check1: true, check2: true, homework: true, mockTest: false });
    expect(bounds.minY).toBeGreaterThanOrEqual(0);
    expect(bounds.maxY).toBeLessThanOrEqual(10);
    expect(bounds.ticks.length).toBeGreaterThanOrEqual(3);
  });
});
