import { produce, type Draft } from 'immer'
import { create } from 'zustand'
import type { FurnitureDef, Home, Layout } from '../model/types'

export interface DocSnapshot {
  home: Home | null
  layouts: Layout[]
  library: FurnitureDef[]
}

interface DocState extends DocSnapshot {
  past: DocSnapshot[]
  future: DocSnapshot[]
  /** Bumped by loads so autosave can reset its baseline instead of writing loaded data back. */
  loadEpoch: number
  loadHome: (home: Home, layouts: Layout[]) => void
  closeHome: () => void
  loadLibrary: (library: FurnitureDef[]) => void
  apply: (recipe: (draft: Draft<DocSnapshot>) => void) => void
  /** Start of a drag: records one undo step, then applyLive updates without adding history. */
  beginGesture: () => void
  applyLive: (recipe: (draft: Draft<DocSnapshot>) => void) => void
  undo: () => void
  redo: () => void
}

const HISTORY_LIMIT = 200

const snap = (s: DocSnapshot): DocSnapshot => ({ home: s.home, layouts: s.layouts, library: s.library })

export const useDoc = create<DocState>((set, get) => ({
  home: null,
  layouts: [],
  library: [],
  past: [],
  future: [],
  loadEpoch: 0,
  loadHome: (home, layouts) =>
    set((s) => ({
      home,
      layouts: [...layouts].sort((a, b) => a.order - b.order),
      past: [],
      future: [],
      loadEpoch: s.loadEpoch + 1,
    })),
  closeHome: () => set((s) => ({ home: null, layouts: [], past: [], future: [], loadEpoch: s.loadEpoch + 1 })),
  loadLibrary: (library) => set((s) => ({ library, loadEpoch: s.loadEpoch + 1 })),
  apply: (recipe) => {
    const cur = snap(get())
    const next = produce(cur, recipe)
    if (next === cur) return
    set((s) => ({ ...next, past: [...s.past, cur].slice(-HISTORY_LIMIT), future: [] }))
  },
  beginGesture: () => set((s) => ({ past: [...s.past, snap(s)].slice(-HISTORY_LIMIT), future: [] })),
  applyLive: (recipe) => {
    const cur = snap(get())
    const next = produce(cur, recipe)
    if (next !== cur) set(next)
  },
  undo: () => {
    const s = get()
    const prev = s.past[s.past.length - 1]
    if (!prev) return
    set({ ...prev, past: s.past.slice(0, -1), future: [snap(s), ...s.future] })
  },
  redo: () => {
    const s = get()
    const next = s.future[0]
    if (!next) return
    set({ ...next, past: [...s.past, snap(s)], future: s.future.slice(1) })
  },
}))
