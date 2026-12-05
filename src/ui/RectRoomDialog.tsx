import { useState } from 'react'
import { wallPolygon } from '../geometry/walls'
import { aabbOf } from '../geometry/vec'
import { newId } from '../model/ids'
import type { Pt } from '../model/types'
import { useDoc } from '../store/docStore'
import { useEditor } from '../store/editorStore'

/** Builds a room from its inside measurements, placing wall centerlines half a thickness outside. */
export function RectRoomDialog({ onClose }: { onClose: () => void }) {
  const [form, setForm] = useState({ name: '', width: 400, length: 350, thickness: useEditor.getState().wallThickness })
  const valid = form.width > 0 && form.length > 0 && form.thickness > 0

  const create = () => {
    if (!valid) return
    const { width: W, length: L, thickness: t } = form
    useDoc.getState().apply((d) => {
      const bp = d.home?.blueprint
      if (!bp) return
      const pts = [...bp.walls.flatMap((w) => wallPolygon(w)), ...bp.rooms.flatMap((r) => r.polygon)]
      const b = pts.length ? aabbOf(pts) : null
      const x0 = b ? Math.ceil((b.maxX + 100 + t) / 10) * 10 : 0
      const y0 = b ? Math.round(b.minY + t) : 0
      const h = t / 2
      const c: Pt[] = [
        { x: x0 - h, y: y0 - h },
        { x: x0 + W + h, y: y0 - h },
        { x: x0 + W + h, y: y0 + L + h },
        { x: x0 - h, y: y0 + L + h },
      ]
      c.forEach((a, i) => bp.walls.push({ id: newId(), a, b: c[(i + 1) % 4], thickness: t }))
      bp.rooms.push({
        id: newId(),
        name: form.name.trim() || `Room ${bp.rooms.length + 1}`,
        color: ['#fde68a', '#bfdbfe', '#bbf7d0', '#fecaca', '#ddd6fe'][bp.rooms.length % 5],
        polygon: [
          { x: x0, y: y0 },
          { x: x0 + W, y: y0 },
          { x: x0 + W, y: y0 + L },
          { x: x0, y: y0 + L },
        ],
      })
    })
    const ed = useEditor.getState()
    ed.set({ fitNonce: ed.fitNonce + 1, tool: 'select' })
    onClose()
  }

  const num = (label: string, key: 'width' | 'length' | 'thickness') => (
    <label className="field">
      <span>{label}</span>
      <input type="number" min={1} value={form[key]} onChange={(e) => setForm({ ...form, [key]: Number(e.target.value) })} />
    </label>
  )

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <form
        className="modal small-modal"
        onMouseDown={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault()
          create()
        }}
      >
        <h2>Rectangular room</h2>
        <p className="muted small">Enter the inside measurements (wall to wall). Walls are built around them; you can then drag their corners, add doors, or draw more walls.</p>
        <label className="field">
          <span>Name</span>
          <input autoFocus placeholder="e.g. Living room" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </label>
        <div className="row">
          {num('Inside width (cm)', 'width')}
          {num('Inside length (cm)', 'length')}
        </div>
        {num('Wall thickness (cm)', 'thickness')}
        <div className="modal-actions">
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="primary" type="submit" disabled={!valid}>
            Create
          </button>
        </div>
      </form>
    </div>
  )
}
