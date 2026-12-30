import { useEffect, useRef, useState } from 'preact/hooks';
import uPlot from 'uplot';
import 'uplot/dist/uPlot.min.css';
import type { TrendPoint } from '../domain/trend';
import { addDays, keyToLocalTs } from '../lib/date';

const RANGES = [
  { id: '1M', days: 30 },
  { id: '3M', days: 91 },
  { id: '1Y', days: 365 },
  { id: 'All', days: Infinity },
] as const;

interface Props {
  points: TrendPoint[];
  goalLb?: number;
}

function cssVar(name: string) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

export function WeightChart({ points, goalLb }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const [range, setRange] = useState<(typeof RANGES)[number]['id']>('3M');

  useEffect(() => {
    if (!el.current || points.length === 0) return;
    const r = RANGES.find((x) => x.id === range)!;
    const lastDay = points[points.length - 1].day;
    const fromDay = r.days === Infinity ? points[0].day : addDays(lastDay, -r.days);
    const shown = points.filter((p) => p.day >= fromDay);

    const xs = shown.map((p) => keyToLocalTs(p.day, 12) / 1000);
    const raw = shown.map((p) => (p.raw === undefined ? null : p.raw));
    const trend = shown.map((p) => p.trend);
    const series: uPlot.Series[] = [
      {},
      {
        label: 'Scale',
        stroke: cssVar('--raw'),
        width: 0,
        points: { show: true, size: 6, fill: cssVar('--raw'), stroke: cssVar('--raw') },
        value: (_u, v) => (v == null ? '–' : `${v.toFixed(1)} lb`),
      },
      {
        label: 'Trend',
        stroke: cssVar('--brand'),
        width: 3,
        points: { show: false },
        value: (_u, v) => (v == null ? '–' : `${v.toFixed(1)} lb`),
      },
    ];
    const data: uPlot.AlignedData = [xs, raw, trend];
    if (goalLb) {
      series.push({ label: 'Goal', stroke: cssVar('--good'), dash: [6, 6], width: 1.5, points: { show: false } });
      data.push(xs.map(() => goalLb));
    }

    const all = [...raw, ...trend].filter((v): v is number => v != null);
    let lo = Math.min(...all);
    let hi = Math.max(...all);
    if (goalLb && goalLb >= lo - 10) lo = Math.min(lo, goalLb);
    if (hi - lo < 4) { hi += 2; lo -= 2; }

    const axis = { stroke: cssVar('--muted'), grid: { stroke: cssVar('--line'), width: 1 }, ticks: { stroke: cssVar('--line') } };
    const opts: uPlot.Options = {
      width: el.current.clientWidth,
      height: 240,
      series,
      scales: { x: { time: true }, y: { range: [Math.floor(lo - 1), Math.ceil(hi + 1)] } },
      axes: [axis, { ...axis, size: 44 }],
      legend: { live: true },
      cursor: { points: { size: 8 } },
    };
    const plot = new uPlot(opts, data, el.current);
    const ro = new ResizeObserver(() => el.current && plot.setSize({ width: el.current.clientWidth, height: 240 }));
    ro.observe(el.current);
    return () => {
      ro.disconnect();
      plot.destroy();
    };
  }, [points, range, goalLb]);

  if (points.length === 0) return <p class="muted">Your chart appears after the first weigh-in.</p>;

  return (
    <div>
      <div class="chips" role="group" aria-label="Chart range">
        {RANGES.map((r) => (
          <button
            key={r.id}
            class={r.id === range ? 'chip on' : 'chip'}
            aria-pressed={r.id === range}
            onClick={() => setRange(r.id)}
          >
            {r.id}
          </button>
        ))}
      </div>
      <div
        ref={el}
        class="chart"
        role="img"
        aria-label={`Weight chart. Latest trend ${points[points.length - 1].trend.toFixed(1)} lb.`}
      />
    </div>
  );
}
