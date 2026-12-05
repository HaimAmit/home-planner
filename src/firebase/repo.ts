import * as firestoreRepo from './firestoreRepo'
import * as localRepo from './localRepo'

export type { HomeSummary } from './firestoreRepo'

export const LOCAL_MODE = import.meta.env.VITE_LOCAL_DEV === 'true'

const impl = LOCAL_MODE ? localRepo : firestoreRepo

export const { listHomes, createHome, renameHome, deleteHome, loadHome, saveHome, saveLayout, removeLayout, saveDef, removeDef, loadLibrary } = impl
