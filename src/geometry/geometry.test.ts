import { describe, expect, it } from 'vitest'
import type { Blueprint, FurnitureDef, PlacedItem } from '../model/types'
import { analyzeLayout, buildGeometries, convexOverlap } from './collision'
import { distanceGuides } from './guides'
import { convexParts, outline } from './shapes'
import { snapItem, snapPoint } from './snap'
import { doorCandidate, doorGeometry, doorSideDistances, solidWallPolygons, wallPolygon } from './walls'
import { polygonArea, rotate } from './vec'

const sq = (x0: number, y0: number, s: number) => [
  { x: x0, y: y0 },
  { x: x0 + s, y: y0 },
  { x: x0 + s, y: y0 + s },
  { x: x0, y: y0 + s },
]

const def = (id: string, w: number, d: number, extra: Partial<FurnitureDef> = {}): FurnitureDef => ({
  id,
  name: id,
  category: 'x',
  color: '#ccc',
  shape: { kind: 'rect', w, d },
  clearance: { front: 0, back: 0, left: 0, right: 0 },
  ...extra,
})

const room = (): Blueprint => ({
  walls: [
    { id: 'w1', a: { x: 0, y: 0 }, b: { x: 400, y: 0 }, thickness: 10 },
    { id: 'w2', a: { x: 400, y: 0 }, b: { x: 400, y: 300 }, thickness: 10 },
    { id: 'w3', a: { x: 400, y: 300 }, b: { x: 0, y: 300 }, thickness: 10 },
    { id: 'w4', a: { x: 0, y: 300 }, b: { x: 0, y: 0 }, thickness: 10 },
  ],
  doors: [],
  rooms: [],
})

describe('vec', () => {
  it('computes polygon area with shoelace', () => {
    expect(polygonArea(sq(0, 0, 100))).toBe(10000)
  })
  it('rotates 90 degrees clockwise on screen axes', () => {
    const p = rotate({ x: 1, y: 0 }, 90)
    expect(p.x).toBeCloseTo(0)
    expect(p.y).toBeCloseTo(1)
  })
})

describe('shapes', () => {
  it('L outline area equals sum of its convex parts', () => {
    const s = { kind: 'L', w: 250, d: 160, barD: 90, armW: 90, side: 'left' } as const
    const parts = convexParts(s).reduce((a, p) => a + polygonArea(p), 0)
    expect(polygonArea(outline(s))).toBeCloseTo(parts)
    expect(parts).toBe(250 * 90 + 90 * 70)
  })
  it('U shape has three parts', () => {
    expect(convexParts({ kind: 'U', w: 300, d: 200, barD: 80, armW: 80 })).toHaveLength(3)
  })
})

describe('SAT', () => {
  it('detects overlap and ignores touching', () => {
    expect(convexOverlap(sq(0, 0, 10), sq(5, 5, 10))).toBe(true)
    expect(convexOverlap(sq(0, 0, 10), sq(10, 0, 10))).toBe(false)
    expect(convexOverlap(sq(0, 0, 10), sq(20, 0, 10))).toBe(false)
  })
})

describe('walls and doors', () => {
  it('wall polygon includes square caps', () => {
    const poly = wallPolygon({ id: 'w', a: { x: 0, y: 0 }, b: { x: 100, y: 0 }, thickness: 10 })
    expect(polygonArea(poly)).toBeCloseTo(110 * 10)
  })
  it('door cuts the wall into two solid pieces', () => {
    const bp = room()
    bp.doors.push({ id: 'd', wallId: 'w1', offset: 100, width: 80, hinge: 'start', side: 1 })
    const pieces = solidWallPolygons(bp.walls, bp.doors).filter((p) => p.wallId === 'w1')
    expect(pieces).toHaveLength(2)
    const total = pieces.reduce((a, p) => a + polygonArea(p.poly), 0)
    expect(total).toBeCloseTo((410 - 80) * 10)
  })
  it('door swing arc spans a quarter circle from the hinge', () => {
    const bp = room()
    const g = doorGeometry({ id: 'd', wallId: 'w1', offset: 100, width: 80, hinge: 'start', side: 1 }, bp.walls[0])
    expect(g.hinge).toEqual({ x: 100, y: 0 })
    expect(g.openTip.x).toBeCloseTo(100)
    expect(g.openTip.y).toBeCloseTo(80)
  })
})

describe('analyzeLayout', () => {
  const defs = new Map([
    ['bed', def('bed', 160, 200)],
    ['closet', def('closet', 100, 60, { clearance: { front: 60, back: 0, left: 0, right: 0 } })],
  ])

  it('reports overlapping items', () => {
    const items: PlacedItem[] = [
      { id: 'a', defId: 'bed', x: 150, y: 150, rotation: 0 },
      { id: 'b', defId: 'bed', x: 200, y: 150, rotation: 0 },
    ]
    const c = analyzeLayout(room(), buildGeometries(items, defs))
    expect(c.filter((x) => x.message.startsWith('Overlaps'))).toHaveLength(2)
  })

  it('reports wall intersection and blocked clearance', () => {
    const items: PlacedItem[] = [
      { id: 'c', defId: 'closet', x: 100, y: 30, rotation: 0 },
      { id: 'b', defId: 'bed', x: 100, y: 180, rotation: 0 },
    ]
    const c = analyzeLayout(room(), buildGeometries(items, defs))
    expect(c.some((x) => x.itemId === 'c' && x.message === 'Intersects a wall')).toBe(true)
    expect(c.some((x) => x.itemId === 'c' && x.zone === 'clearance')).toBe(true)
  })

  it('clean layout has no conflicts', () => {
    const items: PlacedItem[] = [{ id: 'b', defId: 'bed', x: 200, y: 150, rotation: 0 }]
    expect(analyzeLayout(room(), buildGeometries(items, defs))).toEqual([])
  })

  it('reports an item blocking a door swing', () => {
    const bp = room()
    bp.doors.push({ id: 'd', wallId: 'w1', offset: 100, width: 80, hinge: 'start', side: 1 })
    const items: PlacedItem[] = [{ id: 'b', defId: 'closet', x: 140, y: 70, rotation: 0 }]
    const c = analyzeLayout(bp, buildGeometries(items, defs))
    expect(c.some((x) => x.message === 'Blocks a door swing')).toBe(true)
  })
})

describe('snapping', () => {
  it('snaps an item flush to a nearby wall face', () => {
    const obstacles = solidWallPolygons(room().walls, []).map((p) => p.poly)
    const r = snapItem({ x: 88, y: 150 }, { kind: 'rect', w: 160, d: 200 }, 0, obstacles, 10, 5)
    expect(r.snappedX).toBe(true)
    expect(r.x).toBe(85)
  })
  it('swaps extents when rotated 90', () => {
    const obstacles = solidWallPolygons(room().walls, []).map((p) => p.poly)
    const r = snapItem({ x: 108, y: 150 }, { kind: 'rect', w: 160, d: 200 }, 90, obstacles, 10, 5)
    expect(r.x).toBe(105)
  })
  it('locks drawing angle to steps', () => {
    const p = snapPoint({ x: 100, y: 3 }, { vertices: [], threshold: 5, gridStep: 5, from: { x: 0, y: 0 }, angleStep: 15 })
    expect(p).toEqual({ x: 100, y: 0 })
  })
})

describe('guides', () => {
  it('measures distance from each side to walls', () => {
    const obstacles = solidWallPolygons(room().walls, []).map((p) => p.poly)
    const g = distanceGuides({ x: 200, y: 150, rotation: 0 }, { kind: 'rect', w: 100, d: 100 }, obstacles)
    const d = g.map((x) => Math.round(x.distance)).sort((a, b) => a - b)
    expect(d).toEqual([95, 95, 145, 145])
  })
})

describe('door side distances', () => {
  it('measures to the inner face of the corner walls on the swing side', () => {
    const bp = room()
    const door = { id: 'd', wallId: 'w1', offset: 100, width: 80, hinge: 'start' as const, side: 1 as const }
    const { start, end } = doorSideDistances(door, bp.walls[0], bp.walls)
    expect(start.distance).toBeCloseTo(95)
    expect(end.distance).toBeCloseTo(400 - 180 - 5)
  })
  it('measures to the wall end when nothing is joined there', () => {
    const w = { id: 'w', a: { x: 0, y: 0 }, b: { x: 300, y: 0 }, thickness: 10 }
    const { start, end } = doorSideDistances({ id: 'd', wallId: 'w', offset: 50, width: 80, hinge: 'start', side: -1 }, w, [w])
    expect(start.distance).toBeCloseTo(55)
    expect(end.distance).toBeCloseTo(175)
  })
  it('door candidate opens towards the pointer side and snaps offset', () => {
    const walls = room().walls
    const c = doorCandidate(walls, { x: 203, y: 20 }, 15, 80, 5)
    expect(c?.wall.id).toBe('w1')
    expect(c?.door.side).toBe(1)
    const gap = doorSideDistances(c!.door, c!.wall, walls).start.distance
    expect(gap % 5).toBeCloseTo(0)
  })
})
