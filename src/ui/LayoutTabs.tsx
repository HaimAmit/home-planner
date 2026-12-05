import { useState } from 'react'
import { newId } from '../model/ids'
import { useDoc } from '../store/docStore'
import { useEditor } from '../store/editorStore'

const nextName = (names: string[]) => {
  for (let i = 0; i < 26; i++) {
    const n = `Option ${String.fromCharCode(65 + i)}`
    if (!names.includes(n)) return n
  }
  return `Option ${names.length + 1}`
}

export function LayoutTabs() {
  const layouts = useDoc((s) => s.layouts)
  const activeId = useEditor((s) => s.activeLayoutId)
  const set = useEditor((s) => s.set)
  const [renaming, setRenaming] = useState<string | null>(null)
  const apply = useDoc.getState().apply

  const create = (copyFrom?: string) => {
    const id = newId()
    apply((d) => {
      const src = d.layouts.find((l) => l.id === copyFrom)
      const order = Math.max(-1, ...d.layouts.map((l) => l.order)) + 1
      d.layouts.push({
        id,
        order,
        name: src ? `${src.name} copy` : nextName(d.layouts.map((l) => l.name)),
        items: src ? src.items.map((i) => ({ ...i, id: newId() })) : [],
      })
    })
    set({ activeLayoutId: id, selection: null })
  }

  const remove = (id: string) => {
    const l = layouts.find((x) => x.id === id)
    if (!l || layouts.length <= 1 || !confirm(`Delete layout "${l.name}"?`)) return
    apply((d) => {
      d.layouts = d.layouts.filter((x) => x.id !== id)
    })
    set({ activeLayoutId: layouts.find((x) => x.id !== id)?.id ?? null, selection: null })
  }

  const rename = (id: string, name: string) => {
    setRenaming(null)
    if (!name.trim()) return
    apply((d) => {
      const l = d.layouts.find((x) => x.id === id)
      if (l) l.name = name.trim()
    })
  }

  return (
    <div className="tabs">
      {layouts.map((l) => (
        <div
          key={l.id}
          className={`tab ${l.id === activeId ? 'active' : ''}`}
          onClick={() => set({ activeLayoutId: l.id, selection: null })}
          onDoubleClick={() => setRenaming(l.id)}
          title="Double-click to rename"
        >
          {renaming === l.id ? (
            <input
              autoFocus
              defaultValue={l.name}
              onBlur={(e) => rename(l.id, e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
                if (e.key === 'Escape') setRenaming(null)
              }}
            />
          ) : (
            <span>{l.name}</span>
          )}
          {l.id === activeId && layouts.length > 1 && (
            <button
              className="tab-close"
              title="Delete layout"
              onClick={(e) => {
                e.stopPropagation()
                remove(l.id)
              }}
            >
              ×
            </button>
          )}
        </div>
      ))}
      <button className="tab-add" title="New empty layout" onClick={() => create()}>
        ＋
      </button>
      {activeId && (
        <button className="tab-add" title="Duplicate this layout" onClick={() => create(activeId)}>
          ⧉ Duplicate
        </button>
      )}
    </div>
  )
}
