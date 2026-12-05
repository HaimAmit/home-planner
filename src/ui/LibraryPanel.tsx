import { useMemo, useState } from 'react'
import { LIBRARY_MIME } from '../canvas/PlanCanvas'
import { stageRef } from '../canvas/stageRef'
import { shapeSummary } from '../geometry/shapes'
import { newId } from '../model/ids'
import type { FurnitureDef } from '../model/types'
import { addItem } from '../store/actions'
import { useDoc } from '../store/docStore'
import { useEditor } from '../store/editorStore'
import { ObjectEditor } from './ObjectEditor'

export function LibraryPanel() {
  const library = useDoc((s) => s.library)
  const layouts = useDoc((s) => s.layouts)
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<FurnitureDef | null | 'new'>(null)

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase()
    const m = new Map<string, FurnitureDef[]>()
    for (const d of library) {
      if (q && !`${d.name} ${d.category}`.toLowerCase().includes(q)) continue
      m.set(d.category, [...(m.get(d.category) ?? []), d])
    }
    return [...m.entries()].sort(([a], [b]) => a.localeCompare(b))
  }, [library, query])

  const placeAtCenter = (def: FurnitureDef) => {
    const { view } = useEditor.getState()
    const stage = stageRef.current
    const w = stage?.width() ?? 800
    const h = stage?.height() ?? 600
    addItem(def, { x: (w / 2 - view.x) / view.scale, y: (h / 2 - view.y) / view.scale })
  }

  const remove = (def: FurnitureDef) => {
    const used = layouts.reduce((n, l) => n + l.items.filter((i) => i.defId === def.id).length, 0)
    const msg = used
      ? `"${def.name}" is placed ${used} time(s) in this home (and maybe in other homes). Delete it and all its copies?`
      : `Delete "${def.name}" from the library?`
    if (!confirm(msg)) return
    useDoc.getState().apply((d) => {
      d.library = d.library.filter((x) => x.id !== def.id)
      d.layouts.forEach((l) => (l.items = l.items.filter((i) => i.defId !== def.id)))
    })
  }

  const duplicate = (def: FurnitureDef) =>
    useDoc.getState().apply((d) => {
      d.library.push({ ...def, id: newId(), name: `${def.name} (copy)` })
    })

  return (
    <aside className="library">
      <div className="library-head">
        <h2>Objects</h2>
        <button className="primary small" onClick={() => setEditing('new')}>
          + New
        </button>
      </div>
      <input className="search" placeholder="Search…" value={query} onChange={(e) => setQuery(e.target.value)} />
      <div className="library-list">
        {groups.map(([cat, defs]) => (
          <section key={cat}>
            <h3>{cat}</h3>
            {defs.map((d) => (
              <div
                key={d.id}
                className="lib-item"
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData(LIBRARY_MIME, d.id)
                  e.dataTransfer.effectAllowed = 'copy'
                }}
                onDoubleClick={() => placeAtCenter(d)}
                title="Drag onto the plan, or double-click to add it at the center"
              >
                <span className="swatch" style={{ background: d.color }} />
                <span className="lib-name">
                  {d.name}
                  <small>{shapeSummary(d.shape)}</small>
                </span>
                <span className="lib-actions">
                  <button title="Add to plan" onClick={() => placeAtCenter(d)}>
                    ＋
                  </button>
                  <button title="Edit" onClick={() => setEditing(d)}>
                    ✎
                  </button>
                  <button title="Duplicate" onClick={() => duplicate(d)}>
                    ⧉
                  </button>
                  <button title="Delete" onClick={() => remove(d)}>
                    🗑
                  </button>
                </span>
              </div>
            ))}
          </section>
        ))}
        {!groups.length && <p className="muted">No objects match.</p>}
      </div>
      {editing && <ObjectEditor def={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </aside>
  )
}
