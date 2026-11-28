'use client';

import { useId, useState } from 'react';
import { fmtDay, fmtInt } from '@/lib/admin/format';

type Point = { day: string; values: number[] };
type Series = { label: string; color: string };

const W = 600;
const H = 180;

/**
 * 0 and a clean top: 1, 2 or 5 times a power of ten. Never below 2: these are
 * counts, and a mid tick of 0.5 visits means nothing.
 */
function niceMax(value: number) {
  if (value <= 2) return 2;
  const power = 10 ** Math.floor(Math.log10(value));
  return ([1, 2, 5, 10].find((step) => step * power >= value) ?? 10) * power;
}

/**
 * Daily counts as lines on one axis. Every series here counts the same unit
 * on the same scale, so they share the axis honestly. The first series gets a
 * faint area wash; hover or arrow keys move a crosshair with every value.
 */
export function TrendChart({
  series,
  points,
  height = H,
}: {
  series: Series[];
  points: Point[];
  height?: number;
}) {
  const [active, setActive] = useState<number | null>(null);
  const tableId = useId();
  if (points.length === 0) return null;

  const max = niceMax(Math.max(...points.flatMap((point) => point.values), 0));
  const x = (index: number) => (points.length === 1 ? W / 2 : (index / (points.length - 1)) * W);
  const y = (value: number) => H - (value / max) * H;
  const path = (s: number) =>
    points.map((point, i) => `${i === 0 ? 'M' : 'L'}${x(i)},${y(point.values[s] ?? 0)}`).join('');

  const pick = (clientX: number, rect: DOMRect) => {
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    setActive(Math.round(ratio * (points.length - 1)));
  };

  const current = active == null ? null : points[active];
  const left = active == null ? 0 : (x(active) / W) * 100;

  return (
    <div>
      {series.length > 1 && (
        <ul className="text-ink-2 mb-3 flex flex-wrap gap-4 text-xs">
          {series.map((s) => (
            <li key={s.label} className="flex items-center gap-1.5">
              <span aria-hidden className="h-0.5 w-4 rounded" style={{ background: s.color }} />
              {s.label}
            </li>
          ))}
        </ul>
      )}

      <div className="flex gap-2">
        {/* Y axis: three clean ticks, in text ink. */}
        <div
          aria-hidden
          className="text-ink-3 flex flex-col justify-between py-0 text-right font-mono text-[0.65rem] tabular-nums"
          style={{ height }}
        >
          <span className="-translate-y-1/2">{fmtInt(max)}</span>
          <span>{fmtInt(max / 2)}</span>
          <span className="translate-y-1/2">0</span>
        </div>

        <div
          className="focus-visible:outline-indigo relative flex-1 rounded outline-offset-4 focus-visible:outline-2"
          style={{ height }}
          role="img"
          aria-label={`Biểu đồ theo ngày: ${series.map((s) => s.label).join(', ')}. Bảng số liệu ở dưới.`}
          aria-describedby={tableId}
          tabIndex={0}
          onPointerMove={(event) =>
            pick(event.clientX, event.currentTarget.getBoundingClientRect())
          }
          onPointerLeave={() => setActive(null)}
          onBlur={() => setActive(null)}
          onKeyDown={(event) => {
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
            event.preventDefault();
            const step = event.key === 'ArrowLeft' ? -1 : 1;
            setActive((index) =>
              Math.min(points.length - 1, Math.max(0, (index ?? points.length - 1) + step)),
            );
          }}
        >
          <svg
            viewBox={`0 0 ${W} ${H}`}
            preserveAspectRatio="none"
            className="absolute inset-0 h-full w-full overflow-visible"
            aria-hidden
          >
            {[0, 0.5, 1].map((tick) => (
              <line
                key={tick}
                x1={0}
                x2={W}
                y1={H * tick}
                y2={H * tick}
                stroke="var(--rule)"
                strokeWidth={1}
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {series[0] && (
              <path
                d={`${path(0)}L${x(points.length - 1)},${H}L${x(0)},${H}Z`}
                fill={series[0].color}
                opacity={0.1}
              />
            )}
            {series.map((s, index) => (
              <path
                key={s.label}
                d={path(index)}
                fill="none"
                stroke={s.color}
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {active != null && (
              <line
                x1={x(active)}
                x2={x(active)}
                y1={0}
                y2={H}
                stroke="var(--ink-3)"
                strokeWidth={1}
                vectorEffect="non-scaling-stroke"
              />
            )}
          </svg>

          {/* Markers in HTML, so they stay round however the SVG stretches. */}
          {current &&
            series.map((s, index) => (
              <span
                key={s.label}
                aria-hidden
                className="border-raised pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2"
                style={{
                  left: `${left}%`,
                  top: `${(y(current.values[index] ?? 0) / H) * 100}%`,
                  background: s.color,
                }}
              />
            ))}

          {current && (
            <div
              className="border-rule bg-raised pointer-events-none absolute top-0 z-10 min-w-36 rounded-md border px-3 py-2 text-xs shadow-md"
              style={{
                left: `${left}%`,
                transform: `translateX(${left > 70 ? 'calc(-100% - 12px)' : '12px'})`,
              }}
            >
              <p className="text-ink font-medium">{fmtDay(current.day)}</p>
              {series.map((s, index) => (
                <p
                  key={s.label}
                  className="text-ink-2 mt-1 flex items-center justify-between gap-4"
                >
                  <span className="flex items-center gap-1.5">
                    <span
                      aria-hidden
                      className="size-2 rounded-full"
                      style={{ background: s.color }}
                    />
                    {s.label}
                  </span>
                  <span className="text-ink font-mono tabular-nums">
                    {fmtInt(current.values[index] ?? 0)}
                  </span>
                </p>
              ))}
            </div>
          )}
        </div>
      </div>

      <div
        aria-hidden
        className="text-ink-3 mt-1.5 flex justify-between pl-8 font-mono text-[0.65rem]"
      >
        <span>{fmtDay(points[0]!.day)}</span>
        {points.length > 2 && <span>{fmtDay(points[Math.floor(points.length / 2)]!.day)}</span>}
        <span>{fmtDay(points.at(-1)!.day)}</span>
      </div>

      <details className="mt-3">
        <summary className="text-ink-3 hover:text-ink cursor-pointer text-xs">
          Xem bảng số liệu
        </summary>
        <table id={tableId} className="mt-2 w-full text-left text-xs">
          <thead className="text-ink-3">
            <tr>
              <th className="py-1 font-normal">Ngày (UTC)</th>
              {series.map((s) => (
                <th key={s.label} className="py-1 text-right font-normal">
                  {s.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="font-mono tabular-nums">
            {points.map((point) => (
              <tr key={point.day} className="border-rule border-t">
                <td className="py-1">{fmtDay(point.day)}</td>
                {series.map((s, index) => (
                  <td key={s.label} className="py-1 text-right">
                    {fmtInt(point.values[index] ?? 0)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
