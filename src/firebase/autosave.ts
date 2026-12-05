import { useDoc, type DocSnapshot } from '../store/docStore'
import { useEditor } from '../store/editorStore'
import { removeDef, removeLayout, saveDef, saveHome, saveLayout } from './repo'

const DEBOUNCE_MS = 800

/** Diffs by reference: immer keeps untouched objects identical, so only changed docs are written. */
export const startAutosave = (uid: string) => {
  let baseline: DocSnapshot = pick(useDoc.getState())
  let epoch = useDoc.getState().loadEpoch
  let timer: ReturnType<typeof setTimeout> | null = null
  let running: Promise<void> = Promise.resolve()

  const flush = () => {
    timer = null
    const target = pick(useDoc.getState())
    const from = baseline
    baseline = target
    running = running.then(() => write(uid, from, target))
    return running
  }

  const unsub = useDoc.subscribe((s) => {
    if (s.loadEpoch !== epoch) {
      epoch = s.loadEpoch
      baseline = pick(s)
      return
    }
    const cur = pick(s)
    if (cur.home === baseline.home && cur.layouts === baseline.layouts && cur.library === baseline.library) return
    useEditor.getState().set({ saveStatus: 'pending' })
    if (timer) clearTimeout(timer)
    timer = setTimeout(flush, DEBOUNCE_MS)
  })

  const beforeUnload = (e: BeforeUnloadEvent) => {
    if (timer || useEditor.getState().saveStatus === 'saving') {
      if (timer) {
        clearTimeout(timer)
        void flush()
      }
      e.preventDefault()
    }
  }
  window.addEventListener('beforeunload', beforeUnload)

  return {
    flushNow: () => {
      if (timer) {
        clearTimeout(timer)
        return flush()
      }
      return running
    },
    stop: () => {
      unsub()
      window.removeEventListener('beforeunload', beforeUnload)
      if (timer) {
        clearTimeout(timer)
        void flush()
      }
    },
  }
}

const pick = (s: DocSnapshot): DocSnapshot => ({ home: s.home, layouts: s.layouts, library: s.library })

const write = async (uid: string, from: DocSnapshot, to: DocSnapshot) => {
  const ops: Promise<unknown>[] = []
  if (to.home && to.home !== from.home && to.home.id === from.home?.id) ops.push(saveHome(uid, to.home))
  if (to.home && to.home.id === from.home?.id && to.layouts !== from.layouts) {
    const prev = new Map(from.layouts.map((l) => [l.id, l]))
    for (const l of to.layouts) if (prev.get(l.id) !== l) ops.push(saveLayout(uid, to.home.id, l))
    const ids = new Set(to.layouts.map((l) => l.id))
    for (const l of from.layouts) if (!ids.has(l.id)) ops.push(removeLayout(uid, to.home.id, l.id))
  }
  if (to.library !== from.library) {
    const prev = new Map(from.library.map((d) => [d.id, d]))
    for (const d of to.library) if (prev.get(d.id) !== d) ops.push(saveDef(uid, d))
    const ids = new Set(to.library.map((d) => d.id))
    for (const d of from.library) if (!ids.has(d.id)) ops.push(removeDef(uid, d.id))
  }
  if (!ops.length) return
  useEditor.getState().set({ saveStatus: 'saving' })
  try {
    await Promise.all(ops)
    useEditor.getState().set({ saveStatus: 'saved' })
  } catch (err) {
    console.error('Autosave failed', err)
    useEditor.getState().set({ saveStatus: 'error' })
  }
}
