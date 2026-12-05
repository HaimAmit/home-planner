import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore'
import { newId } from '../model/ids'
import { emptyBlueprint, type FurnitureDef, type Home, type Layout } from '../model/types'
import { PRESETS } from '../presets/presets'
import { db } from './firebase'

const homesCol = (uid: string) => collection(db, 'users', uid, 'homes')
const homeDoc = (uid: string, homeId: string) => doc(db, 'users', uid, 'homes', homeId)
const layoutsCol = (uid: string, homeId: string) => collection(db, 'users', uid, 'homes', homeId, 'layouts')
const layoutDoc = (uid: string, homeId: string, id: string) => doc(db, 'users', uid, 'homes', homeId, 'layouts', id)
const libraryCol = (uid: string) => collection(db, 'users', uid, 'library')
const defDoc = (uid: string, id: string) => doc(db, 'users', uid, 'library', id)

export interface HomeSummary {
  id: string
  name: string
  updatedAt: Date | null
}

export const listHomes = async (uid: string): Promise<HomeSummary[]> => {
  const snap = await getDocs(homesCol(uid))
  return snap.docs
    .map((d) => ({
      id: d.id,
      name: String(d.data().name ?? 'Untitled'),
      updatedAt: (d.data().updatedAt as Timestamp | undefined)?.toDate() ?? null,
    }))
    .sort((a, b) => (b.updatedAt?.getTime() ?? 0) - (a.updatedAt?.getTime() ?? 0))
}

export const createHome = async (uid: string, name: string) => {
  const id = newId()
  const batch = writeBatch(db)
  batch.set(homeDoc(uid, id), { name, blueprint: emptyBlueprint(), createdAt: serverTimestamp(), updatedAt: serverTimestamp() })
  const layoutId = newId()
  batch.set(layoutDoc(uid, id, layoutId), { name: 'Option A', order: 0, items: [] })
  await batch.commit()
  return id
}

export const renameHome = (uid: string, id: string, name: string) =>
  updateDoc(homeDoc(uid, id), { name, updatedAt: serverTimestamp() })

export const deleteHome = async (uid: string, id: string) => {
  const layouts = await getDocs(layoutsCol(uid, id))
  const batch = writeBatch(db)
  layouts.docs.forEach((d) => batch.delete(d.ref))
  batch.delete(homeDoc(uid, id))
  await batch.commit()
}

export const loadHome = async (uid: string, id: string): Promise<{ home: Home; layouts: Layout[] } | null> => {
  const [h, ls] = await Promise.all([getDoc(homeDoc(uid, id)), getDocs(layoutsCol(uid, id))])
  if (!h.exists()) return null
  const data = h.data()
  const home: Home = { id, name: data.name, blueprint: { ...emptyBlueprint(), ...data.blueprint } }
  const layouts: Layout[] = ls.docs.map((d) => ({
    id: d.id,
    name: d.data().name,
    order: d.data().order ?? 0,
    items: d.data().items ?? [],
  }))
  return { home, layouts }
}

export const saveHome = (uid: string, home: Home) =>
  setDoc(homeDoc(uid, home.id), { name: home.name, blueprint: home.blueprint, updatedAt: serverTimestamp() }, { merge: true })

export const saveLayout = (uid: string, homeId: string, l: Layout) =>
  setDoc(layoutDoc(uid, homeId, l.id), { name: l.name, order: l.order, items: l.items })

export const removeLayout = (uid: string, homeId: string, id: string) => deleteDoc(layoutDoc(uid, homeId, id))

export const saveDef = (uid: string, d: FurnitureDef) => {
  const { id, ...rest } = d
  return setDoc(defDoc(uid, id), rest)
}

export const removeDef = (uid: string, id: string) => deleteDoc(defDoc(uid, id))

/** Seeds presets once per user; a flag doc keeps deleted presets from coming back. */
export const loadLibrary = async (uid: string): Promise<FurnitureDef[]> => {
  const userRef = doc(db, 'users', uid)
  const [user, lib] = await Promise.all([getDoc(userRef), getDocs(libraryCol(uid))])
  if (!user.exists() || !user.data().seeded) {
    const batch = writeBatch(db)
    const seeded = PRESETS.map((p) => ({ ...p, id: newId() }))
    seeded.forEach(({ id, ...rest }) => batch.set(defDoc(uid, id), rest))
    batch.set(userRef, { seeded: true }, { merge: true })
    await batch.commit()
    return [...lib.docs.map((d) => ({ id: d.id, ...d.data() }) as FurnitureDef), ...seeded]
  }
  return lib.docs.map((d) => ({ id: d.id, ...d.data() }) as FurnitureDef)
}
