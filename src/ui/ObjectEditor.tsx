import { useMemo, useState } from 'react'
import { clearanceStrips, outline } from '../geometry/shapes'
import { aabbOf } from '../geometry/vec'
import { newId } from '../model/ids'
import type { Clearance, FurnitureDef, Shape, ShapeKind } from '../model/types'
import { useDoc } from '../store/docStore'

const DEFAULT: Omit<FurnitureDef, 'id'> = {
  name: '',
  category: 'Living room',
  color: '#a5b4fc',
  shape: { kind: 'rect', w: 100, d: 60 },
  clearance: { front: 0, back: 0, left: 0, right: 0 },
}

const KIND_LABELS: Record<ShapeKind, string> = { rect: 'Rectangle', round: 'Round / oval', L: 'L-shape', U: 'U-shape' }

const toKind = (s: Shape, kind: ShapeKind): Shape => {
  const { w, d } = s
  const barD = 'barD' in s ? s.barD : Math.round(d * 0.55)
  const armW = 'armW' in s ? s.armW : Math.round(Math.min(w, d) * 0.4)
  switch (kind) {
    case 'rect':
    case 'round':
      return { kind, w, d }
    case 'L':
      return { kind, w, d, barD, armW, side: 'side' in s ? s.side : 'left' }
    case 'U':
      return { kind, w, d, barD, armW }
  }
}

const validate = (s: Shape): string | null => {
  if (s.w < 1 || s.d < 1) return 'Width and depth must be at least 1 cm'
  if (s.kind === 'L' || s.kind === 'U') {
    if (s.barD <= 0 || s.barD >= s.d) return 'Back depth must be between 0 and the total depth'
    if (s.armW <= 0 || (s.kind === 'L' ? s.armW >= s.w : s.armW * 2 >= s.w)) return 'Arm width is too large for this width'
  }
  return null
}

export function ObjectEditor({ def, onClose }: { def: FurnitureDef | null; onClose: () => void }) {
  const [form, setForm] = useState<Omit<FurnitureDef, 'id'>>(def ?? DEFAULT)
  const library = useDoc((s) => s.library)
  const categories = useMemo(() => [...new Set(library.map((d) => d.category))].sort(), [library])
  const error = validate(form.shape) ?? (form.name.trim() ? null : 'Give it a name')

  const setShape = (patch: Partial<Record<string, number | string>>) =>
    setForm((f) => ({ ...f, shape: { ...f.shape, ...patch } as Shape }))
  const setClear = (k: keyof Clearance, v: number) => setForm((f) => ({ ...f, clearance: { ...f.clearance, [k]: v } }))

  const save = () => {
    if (error) return
    const value = { ...form, name: form.name.trim() }
    useDoc.getState().apply((d) => {
      if (def) {
        const i = d.library.findIndex((x) => x.id === def.id)
        if (i >= 0) d.library[i] = { ...value, id: def.id }
      } else d.library.push({ ...value, id: newId() })
    })
    onClose()
  }

  const num = (label: string, value: number, onChange: (v: number) => void) => (
    <label className="field">
      <span>{label}</span>
      <input type="number" min={0} value={value} onChange={(e) => onChange(Math.max(0, Number(e.target.value)))} />
    </label>
  )

  const s = form.shape
  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="modal object-editor" onMouseDown={(e) => e.stopPropagation()}>
        <h2>{def ? 'Edit object' : 'New object'}</h2>
        {def && <p className="muted">Changes apply to every placed copy, in every layout.</p>}
        <div className="object-editor-body">
          <div className="object-form">
            <label className="field">
              <span>Name</span>
              <input autoFocus value={form.name} placeholder="e.g. Living room sofa" onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </label>
            <div className="row">
              <label className="field">
                <span>Category</span>
                <input list="categories" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
                <datalist id="categories">
                  {categories.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </label>
              <label className="field narrow">
                <span>Color</span>
                <input type="color" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} />
              </label>
            </div>
            <div className="kind-picker">
              {(Object.keys(KIND_LABELS) as ShapeKind[]).map((k) => (
                <button key={k} className={s.kind === k ? 'active' : ''} onClick={() => setForm({ ...form, shape: toKind(s, k) })}>
                  {KIND_LABELS[k]}
                </button>
              ))}
            </div>
            <div className="row">
              {num('Width (cm)', s.w, (v) => setShape({ w: v }))}
              {num('Depth (cm)', s.d, (v) => setShape({ d: v }))}
            </div>
            {(s.kind === 'L' || s.kind === 'U') && (
              <div className="row">
                {num('Back depth', s.barD, (v) => setShape({ barD: v }))}
                {num('Arm width', s.armW, (v) => setShape({ armW: v }))}
                {s.kind === 'L' && (
                  <label className="field">
                    <span>Arm side</span>
                    <select value={s.side} onChange={(e) => setShape({ side: e.target.value })}>
                      <option value="left">Left</option>
                      <option value="right">Right</option>
                    </select>
                  </label>
                )}
              </div>
            )}
            <h3>Clearance (free space needed, cm)</h3>
            <div className="row">
              {num('Front', form.clearance.front, (v) => setClear('front', v))}
              {num('Back', form.clearance.back, (v) => setClear('back', v))}
              {num('Left', form.clearance.left, (v) => setClear('left', v))}
              {num('Right', form.clearance.right, (v) => setClear('right', v))}
            </div>
            <p className="muted small">Front is the side with the dark mark. Left/right are as seen looking at the front.</p>
          </div>
          <Preview def={form} />
        </div>
        {error && <p className="error">{error}</p>}
        <div className="modal-actions">
          <button onClick={onClose}>Cancel</button>
          <button className="primary" disabled={!!error} onClick={save}>
            Save
          </button>
        </div>
      </div>
    </div>
  )
}

function Preview({ def }: { def: Omit<FurnitureDef, 'id'> }) {
  const body = outline(def.shape)
  const strips = clearanceStrips(def.shape, def.clearance)
  const b = aabbOf([...body, ...strips.flatMap((x) => x.poly)])
  const pad = 10
  const w = b.maxX - b.minX + pad * 2
  const h = b.maxY - b.minY + pad * 2
  const pts = (poly: { x: number; y: number }[]) => poly.map((p) => `${p.x},${p.y}`).join(' ')
  const s = def.shape
  return (
    <svg className="preview" viewBox={`${b.minX - pad} ${b.minY - pad} ${w} ${h}`} preserveAspectRatio="xMidYMid meet">
      {strips.map((c) => (
        <polygon key={c.side} points={pts(c.poly)} fill="var(--clearance-fill)" stroke="var(--clearance-stroke)" strokeDasharray="4 3" vectorEffect="non-scaling-stroke" />
      ))}
      {s.kind === 'round' ? (
        <ellipse rx={s.w / 2} ry={s.d / 2} fill={def.color} stroke="var(--shape-stroke)" vectorEffect="non-scaling-stroke" />
      ) : (
        <polygon points={pts(body)} fill={def.color} stroke="var(--shape-stroke)" vectorEffect="non-scaling-stroke" />
      )}
      <line x1={-s.w * 0.18} x2={s.w * 0.18} y1={s.d / 2 - 3} y2={s.d / 2 - 3} stroke="var(--front-mark)" strokeWidth={3} strokeLinecap="round" opacity={0.55} vectorEffect="non-scaling-stroke" />
      <text x={0} y={b.maxY + pad * 0.8} textAnchor="middle" fontSize={Math.max(w, h) / 22} fill="var(--muted)">
        front
      </text>
    </svg>
  )
}
