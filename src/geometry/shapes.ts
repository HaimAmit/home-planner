import type { Clearance, FurnitureDef, PlacedItem, Pt, Shape } from '../model/types'
import { toWorld } from './vec'

const rect = (x0: number, y0: number, x1: number, y1: number): Pt[] => [
  { x: x0, y: y0 },
  { x: x1, y: y0 },
  { x: x1, y: y1 },
  { x: x0, y: y1 },
]

export const ellipsePoints = (w: number, d: number, n = 32): Pt[] =>
  Array.from({ length: n }, (_, i) => {
    const t = (i / n) * Math.PI * 2
    return { x: (Math.cos(t) * w) / 2, y: (Math.sin(t) * d) / 2 }
  })

/** Local coords: origin at bounding-box center, back edge at -y, front edge at +y. */
export const outline = (s: Shape): Pt[] => {
  const hw = s.w / 2
  const hd = s.d / 2
  switch (s.kind) {
    case 'rect':
      return rect(-hw, -hd, hw, hd)
    case 'round':
      return ellipsePoints(s.w, s.d)
    case 'L': {
      const yb = -hd + s.barD
      return s.side === 'left'
        ? [
            { x: -hw, y: -hd },
            { x: hw, y: -hd },
            { x: hw, y: yb },
            { x: -hw + s.armW, y: yb },
            { x: -hw + s.armW, y: hd },
            { x: -hw, y: hd },
          ]
        : [
            { x: -hw, y: -hd },
            { x: hw, y: -hd },
            { x: hw, y: hd },
            { x: hw - s.armW, y: hd },
            { x: hw - s.armW, y: yb },
            { x: -hw, y: yb },
          ]
    }
    case 'U': {
      const yb = -hd + s.barD
      return [
        { x: -hw, y: -hd },
        { x: hw, y: -hd },
        { x: hw, y: hd },
        { x: hw - s.armW, y: hd },
        { x: hw - s.armW, y: yb },
        { x: -hw + s.armW, y: yb },
        { x: -hw + s.armW, y: hd },
        { x: -hw, y: hd },
      ]
    }
  }
}

/** Convex pieces, for SAT collision. */
export const convexParts = (s: Shape): Pt[][] => {
  const hw = s.w / 2
  const hd = s.d / 2
  switch (s.kind) {
    case 'rect':
    case 'round':
      return [outline(s)]
    case 'L': {
      const yb = -hd + s.barD
      const arm = s.side === 'left' ? rect(-hw, yb, -hw + s.armW, hd) : rect(hw - s.armW, yb, hw, hd)
      return [rect(-hw, -hd, hw, yb), arm]
    }
    case 'U': {
      const yb = -hd + s.barD
      return [rect(-hw, -hd, hw, yb), rect(-hw, yb, -hw + s.armW, hd), rect(hw - s.armW, yb, hw, hd)]
    }
  }
}

export type ClearanceSide = keyof Clearance

/** Strips around the bounding box, one per side with a positive clearance. Left/right as seen facing the front. */
export const clearanceStrips = (s: Shape, c: Clearance): { side: ClearanceSide; poly: Pt[] }[] => {
  const hw = s.w / 2
  const hd = s.d / 2
  const out: { side: ClearanceSide; poly: Pt[] }[] = []
  if (c.front > 0) out.push({ side: 'front', poly: rect(-hw, hd, hw, hd + c.front) })
  if (c.back > 0) out.push({ side: 'back', poly: rect(-hw, -hd - c.back, hw, -hd) })
  if (c.left > 0) out.push({ side: 'left', poly: rect(-hw - c.left, -hd, -hw, hd) })
  if (c.right > 0) out.push({ side: 'right', poly: rect(hw, -hd, hw + c.right, hd) })
  return out
}

const place = (poly: Pt[], item: Pick<PlacedItem, 'x' | 'y' | 'rotation'>) =>
  poly.map((p) => toWorld(p, item, item.rotation))

export interface ItemGeometry {
  item: PlacedItem
  def: FurnitureDef
  outline: Pt[]
  parts: Pt[][]
  clearance: { side: ClearanceSide; poly: Pt[] }[]
}

export const itemGeometry = (item: PlacedItem, def: FurnitureDef): ItemGeometry => ({
  item,
  def,
  outline: place(outline(def.shape), item),
  parts: convexParts(def.shape).map((p) => place(p, item)),
  clearance: clearanceStrips(def.shape, def.clearance).map((c) => ({ side: c.side, poly: place(c.poly, item) })),
})

export const shapeSummary = (s: Shape) => {
  const base = `${s.w}×${s.d}`
  switch (s.kind) {
    case 'rect':
      return base
    case 'round':
      return `${base} round`
    case 'L':
      return `${base} L (${s.side})`
    case 'U':
      return `${base} U`
  }
}

/** Short segment on the front face, used to show which way an object faces. */
export const frontMark = (s: Shape): [Pt, Pt] => {
  const hw = s.w / 2
  const hd = s.d / 2
  if (s.kind === 'rect' || s.kind === 'round') return [{ x: -s.w * 0.18, y: hd - 3 }, { x: s.w * 0.18, y: hd - 3 }]
  const y = -hd + s.barD - 3
  const [x0, x1] = s.kind === 'U' ? [-hw + s.armW, hw - s.armW] : s.side === 'left' ? [-hw + s.armW, hw] : [-hw, hw - s.armW]
  const mid = (x0 + x1) / 2
  const half = (x1 - x0) * 0.3
  return [{ x: mid - half, y }, { x: mid + half, y }]
}

/** Area where the name label fits: L/U shapes use their solid bar, since the bounding-box centre can fall in the empty notch. */
export const labelBox = (s: Shape): { center: Pt; w: number; d: number } =>
  s.kind === 'L' || s.kind === 'U' ? { center: { x: 0, y: -s.d / 2 + s.barD / 2 }, w: s.w, d: s.barD } : { center: { x: 0, y: 0 }, w: s.w, d: s.d }
