import { useEffect, useState } from 'react'
import { ThemeToggle } from './ThemeToggle'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { PlanCanvas } from '../canvas/PlanCanvas'
import { stageRef } from '../canvas/stageRef'
import { loadHome } from '../firebase/repo'
import { useDoc } from '../store/docStore'
import { useEditor } from '../store/editorStore'
import { TextField } from './fields'
import { LayoutTabs } from './LayoutTabs'
import { LibraryPanel } from './LibraryPanel'
import { PropertiesPanel } from './PropertiesPanel'
import { Toolbar } from './Toolbar'

const STATUS_TEXT = { saved: 'All changes saved', pending: 'Unsaved changes…', saving: 'Saving…', error: 'Save failed — retrying on next change' }

export function EditorPage({ uid, flush }: { uid: string; flush: () => Promise<void> }) {
  const { homeId } = useParams()
  const navigate = useNavigate()
  const home = useDoc((s) => s.home)
  const layouts = useDoc((s) => s.layouts)
  const canUndo = useDoc((s) => s.past.length > 0)
  const canRedo = useDoc((s) => s.future.length > 0)
  const activeLayoutId = useEditor((s) => s.activeLayoutId)
  const saveStatus = useEditor((s) => s.saveStatus)
  const [error, setError] = useState<string | null>(null)
  const [exporting, setExporting] = useState(false)

  useEffect(() => {
    if (!homeId) return
    let cancelled = false
    loadHome(uid, homeId)
      .then((res) => {
        if (cancelled) return
        if (!res) return setError('This home was not found.')
        useDoc.getState().loadHome(res.home, res.layouts)
        const first = [...res.layouts].sort((a, b) => a.order - b.order)[0]
        useEditor.getState().set({ activeLayoutId: first?.id ?? null, selection: null, tool: 'select', draftPoints: [], saveStatus: 'saved' })
      })
      .catch((e) => setError(String(e)))
    return () => {
      cancelled = true
      void flush()
      useDoc.getState().closeHome()
    }
  }, [uid, homeId, flush])

  useEffect(() => {
    if (layouts.length && !layouts.some((l) => l.id === activeLayoutId)) {
      useEditor.getState().set({ activeLayoutId: layouts[0].id, selection: null })
    }
  }, [layouts, activeLayoutId])

  const runExport = async (kind: 'png' | 'a4' | 'a3') => {
    const stage = stageRef.current
    if (!stage) return
    setExporting(true)
    try {
      const { exportPdf, exportPng } = await import('../export/exportPlan')
      if (kind === 'png') await exportPng(stage)
      else await exportPdf(stage, kind)
    } catch (e) {
      alert(e instanceof Error ? e.message : String(e))
    } finally {
      setExporting(false)
    }
  }

  if (error)
    return (
      <div className="center-page">
        <p>{error}</p>
        <button onClick={() => navigate('/')}>Back to homes</button>
      </div>
    )
  if (!home || home.id !== homeId) return <div className="center-page">Loading…</div>

  return (
    <div className="editor">
      <header className="topbar">
        <Link to="/" className="back" title="All homes">
          ← Homes
        </Link>
        <div className="home-name">
          <TextField
            label=""
            value={home.name}
            onCommit={(v) =>
              useDoc.getState().apply((d) => {
                if (d.home && v.trim()) d.home.name = v.trim()
              })
            }
          />
        </div>
        <LayoutTabs />
        <div className="spacer" />
        <button title="Undo (⌘Z)" disabled={!canUndo} onClick={() => useDoc.getState().undo()}>
          ↶
        </button>
        <button title="Redo (⌘⇧Z)" disabled={!canRedo} onClick={() => useDoc.getState().redo()}>
          ↷
        </button>
        <span className={`save-status ${saveStatus}`}>{STATUS_TEXT[saveStatus]}</span>
        <ThemeToggle />
        <div className="export-menu">
          <select
            value=""
            disabled={exporting}
            onChange={(e) => {
              const v = e.target.value as 'png' | 'a4' | 'a3'
              e.target.value = ''
              if (v) void runExport(v)
            }}
          >
            <option value="">{exporting ? 'Exporting…' : 'Export ▾'}</option>
            <option value="png">PNG image</option>
            <option value="a4">PDF to scale (A4)</option>
            <option value="a3">PDF to scale (A3)</option>
          </select>
        </div>
      </header>
      <Toolbar />
      <div className="workspace">
        <LibraryPanel />
        <PlanCanvas />
        <PropertiesPanel />
      </div>
    </div>
  )
}
