import type { FurnitureDef } from '../model/types'

type Preset = Omit<FurnitureDef, 'id'>

const c = (front = 0, back = 0, left = 0, right = 0) => ({ front, back, left, right })

export const PRESETS: Preset[] = [
  { name: 'Single bed 90×200', category: 'Bedroom', color: '#93c5fd', shape: { kind: 'rect', w: 90, d: 200 }, clearance: c(60, 0, 0, 60) },
  { name: 'Double bed 140×200', category: 'Bedroom', color: '#93c5fd', shape: { kind: 'rect', w: 140, d: 200 }, clearance: c(60, 0, 60, 60) },
  { name: 'Queen bed 160×200', category: 'Bedroom', color: '#93c5fd', shape: { kind: 'rect', w: 160, d: 200 }, clearance: c(60, 0, 60, 60) },
  { name: 'King bed 180×200', category: 'Bedroom', color: '#93c5fd', shape: { kind: 'rect', w: 180, d: 200 }, clearance: c(60, 0, 60, 60) },
  { name: 'Nightstand', category: 'Bedroom', color: '#c4b5fd', shape: { kind: 'rect', w: 45, d: 40 }, clearance: c() },
  { name: 'Wardrobe 150×60', category: 'Bedroom', color: '#d6b38a', shape: { kind: 'rect', w: 150, d: 60 }, clearance: c(70) },
  { name: 'Wardrobe 200×60', category: 'Bedroom', color: '#d6b38a', shape: { kind: 'rect', w: 200, d: 60 }, clearance: c(70) },
  { name: 'Dresser', category: 'Bedroom', color: '#d6b38a', shape: { kind: 'rect', w: 120, d: 50 }, clearance: c(60) },
  { name: 'Sofa 2-seat', category: 'Living room', color: '#86efac', shape: { kind: 'rect', w: 170, d: 90 }, clearance: c(50) },
  { name: 'Sofa 3-seat', category: 'Living room', color: '#86efac', shape: { kind: 'rect', w: 220, d: 95 }, clearance: c(50) },
  {
    name: 'L-sofa 260×170',
    category: 'Living room',
    color: '#86efac',
    shape: { kind: 'L', w: 260, d: 170, barD: 95, armW: 95, side: 'left' },
    clearance: c(50),
  },
  { name: 'Armchair', category: 'Living room', color: '#86efac', shape: { kind: 'rect', w: 80, d: 85 }, clearance: c(40) },
  { name: 'Coffee table', category: 'Living room', color: '#fde68a', shape: { kind: 'rect', w: 110, d: 60 }, clearance: c() },
  { name: 'Round coffee table', category: 'Living room', color: '#fde68a', shape: { kind: 'round', w: 80, d: 80 }, clearance: c() },
  { name: 'TV unit', category: 'Living room', color: '#a8a29e', shape: { kind: 'rect', w: 180, d: 40 }, clearance: c() },
  { name: 'Dining table 160×90', category: 'Dining', color: '#fdba74', shape: { kind: 'rect', w: 160, d: 90 }, clearance: c(70, 70, 0, 0) },
  { name: 'Round dining table Ø120', category: 'Dining', color: '#fdba74', shape: { kind: 'round', w: 120, d: 120 }, clearance: c(70, 70, 70, 70) },
  { name: 'Dining chair', category: 'Dining', color: '#fed7aa', shape: { kind: 'rect', w: 45, d: 50 }, clearance: c() },
  { name: 'Desk', category: 'Office', color: '#cbd5e1', shape: { kind: 'rect', w: 140, d: 70 }, clearance: c(80) },
  { name: 'Office chair', category: 'Office', color: '#e2e8f0', shape: { kind: 'round', w: 60, d: 60 }, clearance: c() },
  { name: 'Bookshelf', category: 'Office', color: '#d6b38a', shape: { kind: 'rect', w: 80, d: 30 }, clearance: c(50) },
]
