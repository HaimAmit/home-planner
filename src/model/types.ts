export interface Pt {
  x: number
  y: number
}

export interface Wall {
  id: string
  a: Pt
  b: Pt
  thickness: number
}

export interface Door {
  id: string
  wallId: string
  offset: number
  width: number
  hinge: 'start' | 'end'
  side: 1 | -1
}

export interface Room {
  id: string
  name: string
  polygon: Pt[]
  color: string
}

export interface Blueprint {
  walls: Wall[]
  doors: Door[]
  rooms: Room[]
}

export interface Home {
  id: string
  name: string
  blueprint: Blueprint
}

export type Shape =
  | { kind: 'rect'; w: number; d: number }
  | { kind: 'round'; w: number; d: number }
  | { kind: 'L'; w: number; d: number; barD: number; armW: number; side: 'left' | 'right' }
  | { kind: 'U'; w: number; d: number; barD: number; armW: number }

export type ShapeKind = Shape['kind']

export interface Clearance {
  front: number
  back: number
  left: number
  right: number
}

export interface FurnitureDef {
  id: string
  name: string
  category: string
  color: string
  shape: Shape
  clearance: Clearance
}

export interface PlacedItem {
  id: string
  defId: string
  x: number
  y: number
  rotation: number
  label?: string
  color?: string
}

export interface Layout {
  id: string
  name: string
  order: number
  items: PlacedItem[]
}

export const emptyBlueprint = (): Blueprint => ({ walls: [], doors: [], rooms: [] })
