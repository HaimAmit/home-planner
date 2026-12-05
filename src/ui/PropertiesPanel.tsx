import { useMemo, useState } from 'react'
import { analyzeLayout, buildGeometries } from '../geometry/collision'
import { shapeSummary } from '../geometry/shapes'
import { doorSideDistances, wallDir, wallLength } from '../geometry/walls'
import { add, mul, polygonArea } from '../geometry/vec'
import type { FurnitureDef } from '../model/types'
import { formatArea } from '../model/units'
import { deleteSelection, duplicateItem, moveJoint, updateItem } from '../store/actions'
import { useDoc } from '../store/docStore'
import { useEditor } from '../store/editorStore'
import { NumField, TextField } from './fields'
import { ObjectEditor } from './ObjectEditor'

export function PropertiesPanel() {
  const home = useDoc((s) => s.home)
  const layouts = useDoc((s) => s.layouts)
  const library = useDoc((s) => s.library)
  const selection = useEditor((s) => s.selection)
  const activeLayoutId = useEditor((s) => s.activeLayoutId)
  const [editingDef, setEditingDef] = useState<FurnitureDef | null>(null)

  const layout = layouts.find((l) => l.id === activeLayoutId)
  const defs = useMemo(() => new Map(library.map((d) => [d.id, d])), [library])
  const conflicts = useMemo(
    () => (home && layout ? analyzeLayout(home.blueprint, buildGeometries(layout.items, defs)) : []),
    [home, layout, defs],
  )
  if (!home) return null
  const bp = home.blueprint
  const apply = useDoc.getState().apply

  const body = (() => {
    if (selection?.kind === 'item') {
      const it = layout?.items.find((i) => i.id === selection.id)
      const def = it && defs.get(it.defId)
      if (!it || !def) return null
      const mine = conflicts.filter((c) => c.itemId === it.id)
      return (
        <>
          <h2>{it.label || def.name}</h2>
          <p className="muted">
            {def.name} · {shapeSummary(def.shape)}
          </p>
          <TextField label="Label (this copy only)" value={it.label ?? ''} onCommit={(v) => updateItem(it.id, { label: v || undefined })} />
          <div className="row">
            <NumField label="X (cm)" value={it.x} onCommit={(v) => updateItem(it.id, { x: v })} />
            <NumField label="Y (cm)" value={it.y} onCommit={(v) => updateItem(it.id, { y: v })} />
          </div>
          <div className="row">
            <NumField label="Rotation (°)" value={it.rotation} onCommit={(v) => updateItem(it.id, { rotation: v })} />
            <div className="btn-group">
              <button title="Rotate -90° (Shift+R)" onClick={() => updateItem(it.id, { rotation: it.rotation - 90 })}>
                ⟲
              </button>
              <button title="Rotate 90° (R)" onClick={() => updateItem(it.id, { rotation: it.rotation + 90 })}>
                ⟳
              </button>
            </div>
          </div>
          <label className="field">
            <span>Color (this copy)</span>
            <div className="row">
              <input type="color" value={it.color ?? def.color} onChange={(e) => updateItem(it.id, { color: e.target.value })} />
              {it.color && <button onClick={() => updateItem(it.id, { color: undefined })}>Reset</button>}
            </div>
          </label>
          <div className="actions">
            <button onClick={() => setEditingDef(def)}>Edit object…</button>
            <button onClick={() => duplicateItem(it.id)}>Duplicate</button>
            <button className="danger" onClick={deleteSelection}>
              Delete
            </button>
          </div>
          {mine.length > 0 && (
            <ul className="warnings">
              {mine.map((c, i) => (
                <li key={i} className={c.zone}>
                  {c.message}
                </li>
              ))}
            </ul>
          )}
        </>
      )
    }
    if (selection?.kind === 'wall') {
      const w = bp.walls.find((x) => x.id === selection.id)
      if (!w) return null
      return (
        <>
          <h2>Wall</h2>
          <NumField
            label="Length (cm)"
            min={1}
            value={wallLength(w)}
            onCommit={(v) =>
              apply((d) => {
                const cur = d.home?.blueprint.walls.find((x) => x.id === w.id)
                if (cur) moveJoint(d, { ...cur.b }, add(cur.a, mul(wallDir(w), v)))
              })
            }
          />
          <NumField
            label="Thickness (cm)"
            min={1}
            value={w.thickness}
            onCommit={(v) =>
              apply((d) => {
                const cur = d.home?.blueprint.walls.find((x) => x.id === w.id)
                if (cur) cur.thickness = v
              })
            }
          />
          <p className="muted small">Changing the length moves the wall's end point, and walls joined there follow. Drag the round handles to reshape.</p>
          <div className="actions">
            <button className="danger" onClick={deleteSelection}>
              Delete wall
            </button>
          </div>
        </>
      )
    }
    if (selection?.kind === 'door') {
      const door = bp.doors.find((x) => x.id === selection.id)
      if (!door) return null
      const wall = bp.walls.find((w) => w.id === door.wallId)
      const sides = wall
        ? (() => {
            const { start, end } = doorSideDistances(door, wall, bp.walls)
            const u = wallDir(wall)
            const horizontal = Math.abs(u.x) >= Math.abs(u.y)
            const startIsFirst = horizontal ? u.x > 0 : u.y > 0
            const [first, second] = horizontal ? ['Left side', 'Right side'] : ['Top side', 'Bottom side']
            const list = [
              { label: startIsFirst ? first : second, distance: Math.round(start.distance * 10) / 10, sign: 1 },
              { label: startIsFirst ? second : first, distance: Math.round(end.distance * 10) / 10, sign: -1 },
            ]
            return startIsFirst ? list : list.reverse()
          })()
        : null
      const upd = (patch: Partial<typeof door>) =>
        apply((d) => {
          const cur = d.home?.blueprint.doors.find((x) => x.id === door.id)
          if (cur) Object.assign(cur, patch)
        })
      return (
        <>
          <h2>Door</h2>
          <div className="row">
            <NumField label="Width (cm)" min={10} value={door.width} onCommit={(v) => upd({ width: v })} />
          </div>
          {wall && sides && (
            <>
              <h3>Wall left on each side</h3>
              <div className="row">
                {sides.map((sd) => (
                  <NumField
                    key={sd.label}
                    label={`${sd.label} (cm)`}
                    min={0}
                    value={sd.distance}
                    onCommit={(v) => upd({ offset: Math.round((door.offset + (v - sd.distance) * sd.sign) * 10) / 10 })}
                  />
                ))}
              </div>
              <p className="muted small">Measured on the side the door opens to, up to the corner wall. Total opening: {door.width} cm.</p>
            </>
          )}
          <div className="actions">
            <button onClick={() => upd({ hinge: door.hinge === 'start' ? 'end' : 'start' })}>Flip hinge</button>
            <button onClick={() => upd({ side: door.side === 1 ? -1 : 1 })}>Flip swing side</button>
            <button className="danger" onClick={deleteSelection}>
              Delete
            </button>
          </div>
        </>
      )
    }
    if (selection?.kind === 'room') {
      const r = bp.rooms.find((x) => x.id === selection.id)
      if (!r) return null
      const upd = (patch: Partial<typeof r>) =>
        apply((d) => {
          const cur = d.home?.blueprint.rooms.find((x) => x.id === r.id)
          if (cur) Object.assign(cur, patch)
        })
      return (
        <>
          <h2>Room</h2>
          <TextField label="Name" value={r.name} onCommit={(v) => upd({ name: v || 'Room' })} />
          <label className="field">
            <span>Color</span>
            <input type="color" value={r.color} onChange={(e) => upd({ color: e.target.value })} />
          </label>
          <p>
            Area: <b>{formatArea(polygonArea(r.polygon))}</b>
          </p>
          <p className="muted small">Drag the corner handles to adjust the room.</p>
          <div className="actions">
            <button className="danger" onClick={deleteSelection}>
              Delete room
            </button>
          </div>
        </>
      )
    }
    const total = bp.rooms.reduce((s, r) => s + polygonArea(r.polygon), 0)
    const byItem = new Map<string, string[]>()
    conflicts.forEach((c) => byItem.set(c.itemId, [...(byItem.get(c.itemId) ?? []), c.message]))
    return (
      <>
        <h2>{layout?.name ?? 'Layout'}</h2>
        <p className="muted">
          {layout?.items.length ?? 0} objects · {bp.rooms.length} rooms{total > 0 && ` · ${formatArea(total)}`}
        </p>
        {bp.rooms.length > 0 && (
          <ul className="plain">
            {bp.rooms.map((r) => (
              <li key={r.id}>
                <span className="swatch" style={{ background: r.color }} /> {r.name} — {formatArea(polygonArea(r.polygon))}
              </li>
            ))}
          </ul>
        )}
        <h3>Problems</h3>
        {byItem.size === 0 ? (
          <p className="ok">No overlaps or blocked clearances ✓</p>
        ) : (
          <ul className="warnings">
            {[...byItem.entries()].map(([id, msgs]) => {
              const it = layout?.items.find((i) => i.id === id)
              const name = it ? it.label || defs.get(it.defId)?.name : '?'
              return (
                <li key={id}>
                  <a onClick={() => useEditor.getState().set({ selection: { kind: 'item', id } })}>{name}</a>: {[...new Set(msgs)].join('; ')}
                </li>
              )
            })}
          </ul>
        )}
        <p className="muted small">Select something on the plan to edit it.</p>
      </>
    )
  })()

  return (
    <aside className="properties">
      {body}
      {editingDef && <ObjectEditor def={editingDef} onClose={() => setEditingDef(null)} />}
    </aside>
  )
}

