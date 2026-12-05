import type { Pt } from '../model/types'

export const add = (a: Pt, b: Pt): Pt => ({ x: a.x + b.x, y: a.y + b.y })
export const sub = (a: Pt, b: Pt): Pt => ({ x: a.x - b.x, y: a.y - b.y })
export const mul = (a: Pt, k: number): Pt => ({ x: a.x * k, y: a.y * k })
export const dot = (a: Pt, b: Pt) => a.x * b.x + a.y * b.y
export const cross = (a: Pt, b: Pt) => a.x * b.y - a.y * b.x
export const len = (a: Pt) => Math.hypot(a.x, a.y)
export const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y)
export const norm = (a: Pt): Pt => {
  const l = len(a)
  return l === 0 ? { x: 0, y: 0 } : { x: a.x / l, y: a.y / l }
}
export const perp = (a: Pt): Pt => ({ x: -a.y, y: a.x })
export const rad = (deg: number) => (deg * Math.PI) / 180

export const rotate = (p: Pt, deg: number): Pt => {
  const r = rad(deg)
  const c = Math.cos(r)
  const s = Math.sin(r)
  return { x: p.x * c - p.y * s, y: p.x * s + p.y * c }
}

export const toWorld = (p: Pt, at: Pt, deg: number): Pt => add(rotate(p, deg), at)

export const polygonArea = (poly: Pt[]) => {
  let s = 0
  for (let i = 0; i < poly.length; i++) s += cross(poly[i], poly[(i + 1) % poly.length])
  return Math.abs(s) / 2
}

export const polygonCentroid = (poly: Pt[]): Pt => {
  let a = 0
  let cx = 0
  let cy = 0
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i]
    const q = poly[(i + 1) % poly.length]
    const c = cross(p, q)
    a += c
    cx += (p.x + q.x) * c
    cy += (p.y + q.y) * c
  }
  if (Math.abs(a) < 1e-9) {
    const n = poly.length || 1
    return { x: poly.reduce((s, p) => s + p.x, 0) / n, y: poly.reduce((s, p) => s + p.y, 0) / n }
  }
  return { x: cx / (3 * a), y: cy / (3 * a) }
}

export interface AABB {
  minX: number
  minY: number
  maxX: number
  maxY: number
}

export const aabbOf = (pts: Pt[]): AABB => {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const p of pts) {
    if (p.x < minX) minX = p.x
    if (p.y < minY) minY = p.y
    if (p.x > maxX) maxX = p.x
    if (p.y > maxY) maxY = p.y
  }
  return { minX, minY, maxX, maxY }
}

export const pointSegDist = (p: Pt, a: Pt, b: Pt) => {
  const ab = sub(b, a)
  const l2 = dot(ab, ab)
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, dot(sub(p, a), ab) / l2))
  return dist(p, add(a, mul(ab, t)))
}

export const projectOnSeg = (p: Pt, a: Pt, b: Pt) => {
  const ab = sub(b, a)
  const l2 = dot(ab, ab)
  return l2 === 0 ? 0 : dot(sub(p, a), ab) / Math.sqrt(l2)
}
