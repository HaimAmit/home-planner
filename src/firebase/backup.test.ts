import { describe, expect, it } from 'vitest'
import type { FurnitureDef } from '../model/types'
import { defKey } from './backup'

const desk = (w: number, d: number): FurnitureDef => ({
  id: Math.random().toString(),
  name: 'Desk',
  category: 'Office',
  color: '#cbd5e1',
  shape: { kind: 'rect', w, d },
  clearance: { front: 60, back: 0, left: 0, right: 0 },
})

describe('defKey', () => {
  it('distinguishes objects that differ only in size', () => {
    expect(defKey(desk(120, 60))).not.toBe(defKey(desk(140, 70)))
  })
  it('ignores id and key order', () => {
    const a = desk(120, 60)
    const b = { ...a, id: 'other', shape: { d: 60, w: 120, kind: 'rect' as const } }
    expect(defKey(a)).toBe(defKey(b))
  })
})
