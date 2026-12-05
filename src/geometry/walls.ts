import type { Door, Pt, Wall } from '../model/types'
import { rayHit } from './guides'
import { add, dist, dot, mul, norm, perp, projectOnSeg, sub } from './vec'

export const wallLength = (w: Wall) => dist(w.a, w.b)
export const wallDir = (w: Wall) => norm(sub(w.b, w.a))

/** Square-capped quad so that walls meeting at a corner overlap cleanly. */
export const wallPolygon = (w: Wall): Pt[] => {
  const u = wallDir(w)
  const n = perp(u)
  const h = w.thickness / 2
  const a = sub(w.a, mul(u, h))
  const b = add(w.b, mul(u, h))
  return [add(a, mul(n, h)), add(b, mul(n, h)), sub(b, mul(n, h)), sub(a, mul(n, h))]
}

export interface DoorGeometry {
  door: Door
  wall: Wall
  p0: Pt
  p1: Pt
  hinge: Pt
  closedTip: Pt
  openTip: Pt
  /** Opening cut through the wall, slightly oversized to hide the wall fill. */
  gap: Pt[]
  arc: Pt[]
  sector: Pt[]
}

export const clampDoorOffset = (wall: Wall, width: number, offset: number) =>
  Math.max(0, Math.min(wallLength(wall) - width, offset))

export const doorGeometry = (door: Door, wall: Wall, arcSteps = 16): DoorGeometry => {
  const u = wallDir(wall)
  const n = perp(u)
  const offset = clampDoorOffset(wall, door.width, door.offset)
  const p0 = add(wall.a, mul(u, offset))
  const p1 = add(wall.a, mul(u, offset + door.width))
  const hinge = door.hinge === 'start' ? p0 : p1
  const closedDir = door.hinge === 'start' ? u : mul(u, -1)
  const openDir = mul(n, door.side)
  const h = wall.thickness / 2 + 0.5
  const gap = [add(p0, mul(n, h)), add(p1, mul(n, h)), sub(p1, mul(n, h)), sub(p0, mul(n, h))]
  const arc: Pt[] = []
  for (let i = 0; i <= arcSteps; i++) {
    const t = (i / arcSteps) * (Math.PI / 2)
    arc.push(add(hinge, mul(add(mul(closedDir, Math.cos(t)), mul(openDir, Math.sin(t))), door.width)))
  }
  return {
    door,
    wall,
    p0,
    p1,
    hinge,
    closedTip: add(hinge, mul(closedDir, door.width)),
    openTip: add(hinge, mul(openDir, door.width)),
    gap,
    arc,
    sector: [hinge, ...arc],
  }
}

/** Walls whose endpoints coincide with p, so moving a joint moves every wall on it. */
export const wallsAtPoint = (walls: Wall[], p: Pt, tol = 0.5) => {
  const hits: { wallId: string; end: 'a' | 'b' }[] = []
  for (const w of walls) {
    if (dist(w.a, p) <= tol) hits.push({ wallId: w.id, end: 'a' })
    if (dist(w.b, p) <= tol) hits.push({ wallId: w.id, end: 'b' })
  }
  return hits
}

/** Wall pieces left after cutting out door openings. Only the original wall ends get square caps. */
export const solidWallPolygons = (walls: Wall[], doors: Door[]): { wallId: string; poly: Pt[] }[] => {
  const out: { wallId: string; poly: Pt[] }[] = []
  for (const w of walls) {
    const L = wallLength(w)
    if (L < 1e-6) continue
    const u = wallDir(w)
    const n = perp(u)
    const h = w.thickness / 2
    const cuts = doors
      .filter((d) => d.wallId === w.id)
      .map((d) => {
        const o = clampDoorOffset(w, d.width, d.offset)
        return [o, o + d.width] as const
      })
      .sort((p, q) => p[0] - q[0])
    let from = 0
    const ranges: [number, number][] = []
    for (const [s, e] of cuts) {
      if (s > from) ranges.push([from, s])
      from = Math.max(from, e)
    }
    if (from < L) ranges.push([from, L])
    for (const [s, e] of ranges) {
      const s2 = s === 0 ? -h : s
      const e2 = e >= L ? L + h : e
      const a = add(w.a, mul(u, s2))
      const b = add(w.a, mul(u, e2))
      out.push({ wallId: w.id, poly: [add(a, mul(n, h)), add(b, mul(n, h)), sub(b, mul(n, h)), sub(a, mul(n, h))] })
    }
  }
  return out
}

export interface SideDistance {
  from: Pt
  to: Pt
  distance: number
}

/**
 * Free wall length on each side of a door, measured along the wall face on the swing side,
 * up to the face of the wall it meets at the corner (or the end of the wall if it meets nothing).
 */
export const doorSideDistances = (door: Door, wall: Wall, walls: Wall[]): { start: SideDistance; end: SideDistance } => {
  const g = doorGeometry(door, wall, 1)
  const u = wallDir(wall)
  const n = mul(perp(u), door.side)
  const h = wall.thickness / 2
  const others = walls.filter((w) => w.id !== wall.id).map(wallPolygon)
  const measure = (edge: Pt, dir: Pt, wallEnd: Pt): SideDistance => {
    const from = add(edge, mul(n, h))
    const probe = add(from, mul(n, 0.5))
    const distance = Math.max(0, Math.min(rayHit(probe, dir, others), dist(edge, wallEnd) + h))
    return { from, to: add(from, mul(dir, distance)), distance }
  }
  return { start: measure(g.p0, mul(u, -1), wall.a), end: measure(g.p1, u, wall.b) }
}

export interface DoorCandidate {
  wall: Wall
  door: Door
}

/** The door that a click at p would create: on the nearest wall, opening towards the side p is on. */
export const doorCandidate = (walls: Wall[], p: Pt, tolerance: number, width = 80, gridStep = 1): DoorCandidate | null => {
  let best: { wall: Wall; d: number } | null = null
  for (const w of walls) {
    const d = distToSeg(p, w)
    if (d <= w.thickness / 2 + tolerance && (!best || d < best.d)) best = { wall: w, d }
  }
  if (!best) return null
  const wall = best.wall
  const doorWidth = Math.min(width, Math.floor(wallLength(wall)))
  const side = dot(sub(p, wall.a), perp(wallDir(wall))) >= 0 ? 1 : -1
  const door: Door = { id: '', wallId: wall.id, offset: 0, width: doorWidth, hinge: 'start', side }
  door.offset = snapDoorOffset(door, wall, walls, projectOnSeg(p, wall.a, wall.b) - doorWidth / 2, gridStep)
  return { wall, door }
}

const distToSeg = (p: Pt, w: Wall) => {
  const L = wallLength(w)
  const t = Math.max(0, Math.min(L, projectOnSeg(p, w.a, w.b)))
  return dist(p, add(w.a, mul(wallDir(w), t)))
}

/** Snaps the distance to the corner rather than the raw offset, since that distance is the number shown. */
export const snapDoorOffset = (door: Door, wall: Wall, walls: Wall[], rawOffset: number, gridStep: number) => {
  const offset = clampDoorOffset(wall, door.width, rawOffset)
  if (gridStep <= 0) return offset
  const gap = doorSideDistances({ ...door, offset }, wall, walls).start.distance
  return clampDoorOffset(wall, door.width, offset + Math.round(gap / gridStep) * gridStep - gap)
}
