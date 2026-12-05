import { newId } from '../model/ids'
import { emptyBlueprint, type FurnitureDef, type Home, type Layout } from '../model/types'
import { PRESETS } from '../presets/presets'
import type { HomeSummary } from './firestoreRepo'

interface StoredHome {
  name: string
  blueprint: Home['blueprint']
  updatedAt: number
  layouts: Record<string, Omit<Layout, 'id'>>
}

interface Db {
  seeded: boolean
  homes: Record<string, StoredHome>
  library: Record<string, Omit<FurnitureDef, 'id'>>
}

const KEY = 'home-planner-local-db'

const read = (): Db => {
  const raw = localStorage.getItem(KEY)
  return raw ? JSON.parse(raw) : { seeded: false, homes: {}, library: {} }
}

const mutate = async <T>(fn: (db: Db) => T): Promise<T> => {
  const db = read()
  const out = fn(db)
  localStorage.setItem(KEY, JSON.stringify(db))
  return out
}

export const listHomes = async (_uid: string): Promise<HomeSummary[]> =>
  Object.entries(read().homes)
    .map(([id, h]) => ({ id, name: h.name, updatedAt: new Date(h.updatedAt) }))
    .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())

export const createHome = (_uid: string, name: string) =>
  mutate((db) => {
    const id = newId()
    db.homes[id] = { name, blueprint: emptyBlueprint(), updatedAt: Date.now(), layouts: { [newId()]: { name: 'Option A', order: 0, items: [] } } }
    return id
  })

export const renameHome = (_uid: string, id: string, name: string) =>
  mutate((db) => {
    if (db.homes[id]) db.homes[id].name = name
  })

export const deleteHome = (_uid: string, id: string) =>
  mutate((db) => {
    delete db.homes[id]
  })

export const loadHome = async (_uid: string, id: string): Promise<{ home: Home; layouts: Layout[] } | null> => {
  const h = read().homes[id]
  if (!h) return null
  return {
    home: { id, name: h.name, blueprint: { ...emptyBlueprint(), ...h.blueprint } },
    layouts: Object.entries(h.layouts).map(([lid, l]) => ({ ...l, id: lid })),
  }
}

export const saveHome = (_uid: string, home: Home) =>
  mutate((db) => {
    const h = db.homes[home.id]
    if (h) Object.assign(h, { name: home.name, blueprint: home.blueprint, updatedAt: Date.now() })
  })

export const saveLayout = (_uid: string, homeId: string, l: Layout) =>
  mutate((db) => {
    const { id, ...rest } = l
    const h = db.homes[homeId]
    if (h) {
      h.layouts[id] = rest
      h.updatedAt = Date.now()
    }
  })

export const removeLayout = (_uid: string, homeId: string, id: string) =>
  mutate((db) => {
    delete db.homes[homeId]?.layouts[id]
  })

export const saveDef = (_uid: string, d: FurnitureDef) =>
  mutate((db) => {
    const { id, ...rest } = d
    db.library[id] = rest
  })

export const removeDef = (_uid: string, id: string) =>
  mutate((db) => {
    delete db.library[id]
  })

export const loadLibrary = (_uid: string) =>
  mutate((db) => {
    if (!db.seeded) {
      PRESETS.forEach((p) => (db.library[newId()] = p))
      db.seeded = true
    }
    return Object.entries(db.library).map(([id, d]) => ({ ...d, id }))
  })
