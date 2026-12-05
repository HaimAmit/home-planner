import type { Blueprint, FurnitureDef, PlacedItem, Pt } from '../model/types'
import { itemGeometry, type ClearanceSide, type ItemGeometry } from './shapes'
import { doorGeometry, solidWallPolygons } from './walls'
import { dot, perp, sub } from './vec'

const project = (poly: Pt[], axis: Pt) => {
  let min = Infinity
  let max = -Infinity
  for (const p of poly) {
    const v = dot(p, axis)
    if (v < min) min = v
    if (v > max) max = v
  }
  return [min, max] as const
}

/** SAT for convex polygons. Touching edges (within eps) do not count as overlap. */
export const convexOverlap = (a: Pt[], b: Pt[], eps = 0.5) => {
  for (const poly of [a, b]) {
    for (let i = 0; i < poly.length; i++) {
      const edge = sub(poly[(i + 1) % poly.length], poly[i])
      const l = Math.hypot(edge.x, edge.y)
      if (l < 1e-9) continue
      const axis = perp({ x: edge.x / l, y: edge.y / l })
      const [aMin, aMax] = project(a, axis)
      const [bMin, bMax] = project(b, axis)
      if (aMax - eps <= bMin || bMax - eps <= aMin) return false
    }
  }
  return true
}

export const partsOverlap = (a: Pt[][], b: Pt[][]) => a.some((pa) => b.some((pb) => convexOverlap(pa, pb)))

export interface Conflict {
  itemId: string
  message: string
  zone: 'footprint' | 'clearance'
  side?: ClearanceSide
}

export const buildGeometries = (items: PlacedItem[], defs: Map<string, FurnitureDef>): ItemGeometry[] =>
  items.flatMap((it) => {
    const def = defs.get(it.defId)
    return def ? [itemGeometry(it, def)] : []
  })

const nameOf = (g: ItemGeometry) => g.item.label || g.def.name

export const analyzeLayout = (blueprint: Blueprint, geoms: ItemGeometry[]): Conflict[] => {
  const conflicts: Conflict[] = []
  const walls = solidWallPolygons(blueprint.walls, blueprint.doors)
  const wallById = new Map(blueprint.walls.map((w) => [w.id, w]))
  const doors = blueprint.doors.flatMap((d) => {
    const w = wallById.get(d.wallId)
    return w ? [doorGeometry(d, w, 6)] : []
  })

  const hitsWall = (parts: Pt[][]) => walls.some(({ poly }) => parts.some((p) => convexOverlap(p, poly)))

  for (let i = 0; i < geoms.length; i++) {
    const g = geoms[i]
    for (let j = i + 1; j < geoms.length; j++) {
      const h = geoms[j]
      if (partsOverlap(g.parts, h.parts)) {
        conflicts.push({ itemId: g.item.id, zone: 'footprint', message: `Overlaps ${nameOf(h)}` })
        conflicts.push({ itemId: h.item.id, zone: 'footprint', message: `Overlaps ${nameOf(g)}` })
      }
    }
    if (hitsWall(g.parts)) conflicts.push({ itemId: g.item.id, zone: 'footprint', message: 'Intersects a wall' })
    for (const d of doors) {
      if (g.parts.some((p) => convexOverlap(p, d.sector))) {
        conflicts.push({ itemId: g.item.id, zone: 'footprint', message: 'Blocks a door swing' })
      }
    }
    for (const c of g.clearance) {
      const blockers = geoms.filter((h) => h !== g && h.parts.some((p) => convexOverlap(c.poly, p)))
      for (const h of blockers) {
        conflicts.push({ itemId: g.item.id, zone: 'clearance', side: c.side, message: `${cap(c.side)} clearance blocked by ${nameOf(h)}` })
      }
      if (hitsWall([c.poly])) {
        conflicts.push({ itemId: g.item.id, zone: 'clearance', side: c.side, message: `${cap(c.side)} clearance blocked by a wall` })
      }
    }
  }
  return conflicts
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1)

