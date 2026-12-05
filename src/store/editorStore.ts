import { create } from 'zustand'
import type { Pt } from '../model/types'

export type Tool = 'select' | 'wall' | 'door' | 'room'

export type Selection =
  | { kind: 'item'; id: string }
  | { kind: 'wall'; id: string }
  | { kind: 'door'; id: string }
  | { kind: 'room'; id: string }
  | null

export type SaveStatus = 'saved' | 'pending' | 'saving' | 'error'

export interface View {
  scale: number
  x: number
  y: number
}

interface EditorState {
  tool: Tool
  selection: Selection
  activeLayoutId: string | null
  view: View
  gridStep: number
  wallThickness: number
  showClearance: boolean
  showDimensions: boolean
  draftPoints: Pt[]
  fitNonce: number
  saveStatus: SaveStatus
  set: (patch: Partial<Omit<EditorState, 'set'>>) => void
}

export const useEditor = create<EditorState>((set) => ({
  tool: 'select',
  selection: null,
  activeLayoutId: null,
  view: { scale: 1, x: 40, y: 40 },
  gridStep: 5,
  wallThickness: 15,
  showClearance: true,
  showDimensions: false,
  draftPoints: [],
  fitNonce: 0,
  saveStatus: 'saved',
  set: (patch) => set(patch),
}))
