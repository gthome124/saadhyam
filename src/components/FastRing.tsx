import { STAGES, type FastProgress } from '../domain/fasting';

interface Props {
  p?: FastProgress; // undefined = not fasting
  goalHours: number;
  center: string;
  sub?: string;
}

const SIZE = 260;
const R = 110;
const C = 2 * Math.PI * R;

export function FastRing({ p, goalHours, center, sub }: Props) {
  const frac = p ? p.fraction : 0;
  const over = p ? Math.min(1, p.overHours / goalHours) : 0;
  const ticks = STAGES.filter((s) => s.hours > 0 && s.hours < goalHours);

  return (
    <div class="ring-wrap">
      <svg
        width={SIZE}
        height={SIZE}
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        role="img"
        aria-label={p ? `Fasting ${center}, ${Math.round(frac * 100)}% of ${goalHours} hour goal` : 'Not fasting'}
      >
        <g transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}>
          <circle class="ring-track" cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none" stroke-width="18" />
          <circle
            class="ring-progress"
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={R}
            fill="none"
            stroke-width="18"
            stroke-linecap="round"
            stroke-dasharray={`${C * frac} ${C}`}
          />
          {over > 0 && (
            <circle class="ring-over" cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none" stroke-width="8"
              stroke-linecap="round" stroke-dasharray={`${C * over} ${C}`} />
          )}
        </g>
        {ticks.map((s) => {
          const a = (s.hours / goalHours) * 2 * Math.PI - Math.PI / 2;
          const x1 = SIZE / 2 + (R - 14) * Math.cos(a);
          const y1 = SIZE / 2 + (R - 14) * Math.sin(a);
          const x2 = SIZE / 2 + (R + 14) * Math.cos(a);
          const y2 = SIZE / 2 + (R + 14) * Math.sin(a);
          const reached = !!p && p.hours >= s.hours;
          return (
            <line key={s.name} class={reached ? 'ring-tick reached' : 'ring-tick'} x1={x1} y1={y1} x2={x2} y2={y2} stroke-width="3">
              <title>{`${s.name} (~${s.hours} h)`}</title>
            </line>
          );
        })}
        <text class="ring-text" x={SIZE / 2} y={SIZE / 2 - 4} font-size="34" font-weight="700" data-testid="fast-elapsed">
          {center}
        </text>
        {sub && (
          <text class="ring-text" x={SIZE / 2} y={SIZE / 2 + 26} font-size="14" opacity="0.7">
            {sub}
          </text>
        )}
      </svg>
    </div>
  );
}
