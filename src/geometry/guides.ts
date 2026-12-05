import type { PlacedItem, Pt, Shape } from '../model/types'
import { add, cross, mul, rotate, sub } from './vec'

export interface Guide {
  from: Pt
  to: Pt
  distance: number
}

export const rayHit = (o: Pt, d: Pt, polys: Pt[][]) => {
  let best = Infinity
  for (const poly of polys) {
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i]
      const e = sub(poly[(i + 1) % poly.length], p)
      const den = cross(d, e)
      if (Math.abs(den) < 1e-9) continue
      const op = sub(p, o)
      const t = cross(op, e) / den
      const s = cross(op, d) / den
      if (t >= -0.5 && s >= 0 && s <= 1 && t < best) best = t
    }
  }
  return best
}

/** Distance from each side's midpoint (bounding box) to the nearest obstacle, along the item's own axes. */
export const distanceGuides = (
  item: Pick<PlacedItem, 'x' | 'y' | 'rotation'>,
  shape: Shape,
  obstacles: Pt[][],
  maxDistance = 1500,
): Guide[] => {
  const hw = shape.w / 2
  const hd = shape.d / 2
  const sides: [Pt, Pt][] = [
    [{ x: 0, y: hd }, { x: 0, y: 1 }],
    [{ x: 0, y: -hd }, { x: 0, y: -1 }],
    [{ x: -hw, y: 0 }, { x: -1, y: 0 }],
    [{ x: hw, y: 0 }, { x: 1, y: 0 }],
  ]
  const guides: Guide[] = []
  for (const [lp, ld] of sides) {
    const o = add(rotate(lp, item.rotation), item)
    const d = rotate(ld, item.rotation)
    const t = rayHit(o, d, obstacles)
    if (t === Infinity || t > maxDistance || t < 0.5) continue
    guides.push({ from: o, to: add(o, mul(d, t)), distance: t })
  }
  return guides
}
