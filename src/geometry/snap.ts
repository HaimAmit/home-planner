import type { Pt, Shape } from '../model/types'
import { snapTo } from '../model/units'

interface AxisLine {
  at: number
  from: number
  to: number
}

const collectLines = (polys: Pt[][]) => {
  const vertical: AxisLine[] = []
  const horizontal: AxisLine[] = []
  for (const poly of polys) {
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i]
      const q = poly[(i + 1) % poly.length]
      if (Math.abs(p.x - q.x) < 0.01 && Math.abs(p.y - q.y) > 0.01) {
        vertical.push({ at: p.x, from: Math.min(p.y, q.y), to: Math.max(p.y, q.y) })
      } else if (Math.abs(p.y - q.y) < 0.01 && Math.abs(p.x - q.x) > 0.01) {
        horizontal.push({ at: p.y, from: Math.min(p.x, q.x), to: Math.max(p.x, q.x) })
      }
    }
  }
  return { vertical, horizontal }
}

const bestOffset = (edges: number[], lines: AxisLine[], spanFrom: number, spanTo: number, threshold: number) => {
  let best: number | null = null
  for (const l of lines) {
    if (l.to < spanFrom - threshold || l.from > spanTo + threshold) continue
    for (const e of edges) {
      const d = l.at - e
      if (Math.abs(d) <= threshold && (best === null || Math.abs(d) < Math.abs(best))) best = d
    }
  }
  return best
}

export const halfExtents = (shape: Shape, rotation: number) => {
  const quarter = Math.round(rotation / 90) % 2 !== 0
  return quarter ? { hx: shape.d / 2, hy: shape.w / 2 } : { hx: shape.w / 2, hy: shape.d / 2 }
}

export interface SnapResult {
  x: number
  y: number
  snappedX: boolean
  snappedY: boolean
}

/** Snap edges flush to axis-aligned obstacle edges; otherwise fall back to the grid. */
export const snapItem = (
  pos: Pt,
  shape: Shape,
  rotation: number,
  obstacles: Pt[][],
  threshold: number,
  gridStep: number,
): SnapResult => {
  const axisAligned = Math.abs(rotation / 90 - Math.round(rotation / 90)) < 1e-6
  if (!axisAligned) return { x: snapTo(pos.x, gridStep), y: snapTo(pos.y, gridStep), snappedX: false, snappedY: false }
  const { hx, hy } = halfExtents(shape, rotation)
  const { vertical, horizontal } = collectLines(obstacles)
  const dx = bestOffset([pos.x - hx, pos.x + hx], vertical, pos.y - hy, pos.y + hy, threshold)
  const x = dx === null ? snapTo(pos.x, gridStep) : pos.x + dx
  const dy = bestOffset([pos.y - hy, pos.y + hy], horizontal, x - hx, x + hx, threshold)
  const y = dy === null ? snapTo(pos.y, gridStep) : pos.y + dy
  return { x, y, snappedX: dx !== null, snappedY: dy !== null }
}

/** Point snapping for drawing tools: existing vertices first, then angle lock from the previous point, then grid. */
export const snapPoint = (
  p: Pt,
  opts: { vertices: Pt[]; threshold: number; gridStep: number; from?: Pt; angleStep?: number },
): Pt => {
  let best: Pt | null = null
  let bestD = opts.threshold
  for (const v of opts.vertices) {
    const d = Math.hypot(v.x - p.x, v.y - p.y)
    if (d <= bestD) {
      best = v
      bestD = d
    }
  }
  if (best) return { ...best }
  if (opts.from && opts.angleStep) {
    const dx = p.x - opts.from.x
    const dy = p.y - opts.from.y
    const length = snapTo(Math.hypot(dx, dy), opts.gridStep)
    const step = (opts.angleStep * Math.PI) / 180
    const ang = Math.round(Math.atan2(dy, dx) / step) * step
    return { x: round2(opts.from.x + Math.cos(ang) * length), y: round2(opts.from.y + Math.sin(ang) * length) }
  }
  return { x: snapTo(p.x, opts.gridStep), y: snapTo(p.y, opts.gridStep) }
}

const round2 = (v: number) => Math.round(v * 100) / 100
