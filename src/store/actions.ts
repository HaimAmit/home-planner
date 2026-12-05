import type { Draft } from 'immer'
import { wallsAtPoint } from '../geometry/walls'
import { newId } from '../model/ids'
import type { FurnitureDef, Layout, PlacedItem, Pt } from '../model/types'
import { normDeg } from '../model/units'
import { useDoc, type DocSnapshot } from './docStore'
import { useEditor } from './editorStore'

export const activeLayout = (d: Draft<DocSnapshot> | DocSnapshot, id = useEditor.getState().activeLayoutId) =>
  d.layouts.find((l) => l.id === id) as Layout | undefined

export const updateItem = (id: string, patch: Partial<PlacedItem>, live = false) => {
  const fn = (d: Draft<DocSnapshot>) => {
    const it = activeLayout(d)?.items.find((i) => i.id === id)
    if (!it) return
    Object.assign(it, patch)
    if (patch.rotation !== undefined) it.rotation = normDeg(patch.rotation)
  }
  return live ? useDoc.getState().applyLive(fn) : useDoc.getState().apply(fn)
}

export const addItem = (def: FurnitureDef, at: Pt, rotation = 0) => {
  const id = newId()
  useDoc.getState().apply((d) => {
    activeLayout(d)?.items.push({ id, defId: def.id, x: Math.round(at.x), y: Math.round(at.y), rotation })
  })
  useEditor.getState().set({ selection: { kind: 'item', id }, tool: 'select' })
}

export const duplicateItem = (id: string) => {
  const newItemId = newId()
  useDoc.getState().apply((d) => {
    const l = activeLayout(d)
    const it = l?.items.find((i) => i.id === id)
    if (l && it) l.items.push({ ...it, id: newItemId, x: it.x + 20, y: it.y + 20 })
  })
  useEditor.getState().set({ selection: { kind: 'item', id: newItemId } })
}

export const deleteSelection = () => {
  const sel = useEditor.getState().selection
  if (!sel) return
  useDoc.getState().apply((d) => {
    if (sel.kind === 'item') {
      const l = activeLayout(d)
      if (l) l.items = l.items.filter((i) => i.id !== sel.id)
      return
    }
    if (!d.home) return
    const bp = d.home.blueprint
    if (sel.kind === 'wall') {
      bp.walls = bp.walls.filter((w) => w.id !== sel.id)
      bp.doors = bp.doors.filter((x) => x.wallId !== sel.id)
    }
    if (sel.kind === 'door') bp.doors = bp.doors.filter((x) => x.id !== sel.id)
    if (sel.kind === 'room') bp.rooms = bp.rooms.filter((r) => r.id !== sel.id)
  })
  useEditor.getState().set({ selection: null })
}

/** Moves every wall end sitting on `from`, keeping connected walls joined. */
export const moveJoint = (d: Draft<DocSnapshot>, from: Pt, to: Pt) => {
  const walls = d.home?.blueprint.walls
  if (!walls) return
  for (const hit of wallsAtPoint(walls as never, from)) {
    const w = walls.find((x) => x.id === hit.wallId)
    if (w) w[hit.end] = { x: to.x, y: to.y }
  }
}
