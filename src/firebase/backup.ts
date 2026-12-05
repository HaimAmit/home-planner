import { newId } from '../model/ids'
import type { FurnitureDef, Home, Layout } from '../model/types'
import { createHome, listHomes, loadHome, loadLibrary, removeLayout, saveDef, saveHome, saveLayout } from './repo'

export interface Backup {
  app: 'home-planner'
  version: 1
  homes: { home: Home; layouts: Layout[] }[]
  library: FurnitureDef[]
}

const stable = (v: unknown): unknown =>
  v && typeof v === 'object'
    ? Object.fromEntries(
        Object.entries(v)
          .filter(([, x]) => x !== undefined)
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([k, x]) => [k, stable(x)]),
      )
    : v

export const defKey = ({ id: _id, ...rest }: FurnitureDef) => JSON.stringify(stable(rest))

export const exportBackup = async (uid: string): Promise<Backup> => {
  const summaries = await listHomes(uid)
  const homes = (await Promise.all(summaries.map((h) => loadHome(uid, h.id)))).filter((h) => h !== null)
  return { app: 'home-planner', version: 1, homes, library: await loadLibrary(uid) }
}

export const downloadBackup = async (uid: string) => {
  const blob = new Blob([JSON.stringify(await exportBackup(uid), null, 2)], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `home-planner-backup-${new Date().toISOString().slice(0, 10)}.json`
  a.click()
  URL.revokeObjectURL(a.href)
}

/** Imports homes as new copies; identical library objects are reused so presets aren't duplicated. */
export const importBackup = async (uid: string, data: Backup) => {
  if (data?.app !== 'home-planner' || !Array.isArray(data.homes)) throw new Error('This is not a Home Planner backup file.')
  const existing = new Map((await loadLibrary(uid)).map((d) => [defKey(d), d.id]))
  const defIds = new Map<string, string>()
  for (const def of data.library ?? []) {
    let id = existing.get(defKey(def))
    if (!id) {
      id = newId()
      await saveDef(uid, { ...def, id })
      existing.set(defKey(def), id)
    }
    defIds.set(def.id, id)
  }
  for (const { home, layouts } of data.homes) {
    const id = await createHome(uid, home.name)
    const created = await loadHome(uid, id)
    await saveHome(uid, { ...home, id })
    await Promise.all((created?.layouts ?? []).map((l) => removeLayout(uid, id, l.id)))
    await Promise.all(
      layouts.map((l) =>
        saveLayout(uid, id, { ...l, id: newId(), items: l.items.map((it) => ({ ...it, defId: defIds.get(it.defId) ?? it.defId })) }),
      ),
    )
  }
  return data.homes.length
}
