import { useState } from 'react'
import { useEditor, type Tool } from '../store/editorStore'
import { RectRoomDialog } from './RectRoomDialog'

const TOOLS: { tool: Tool; label: string; icon: string; key: string }[] = [
  { tool: 'select', label: 'Select / move', icon: '➤', key: 'V' },
  { tool: 'wall', label: 'Draw walls', icon: '▭', key: 'W' },
  { tool: 'door', label: 'Add door', icon: '◜', key: 'D' },
  { tool: 'room', label: 'Mark room', icon: '⬠', key: 'A' },
]

export function Toolbar() {
  const { tool, gridStep, wallThickness, showClearance, showDimensions, fitNonce, set } = useEditor()
  const [rectRoom, setRectRoom] = useState(false)
  return (
    <div className="toolbar">
      {TOOLS.map((t) => (
        <button
          key={t.tool}
          className={`tool ${tool === t.tool ? 'active' : ''}`}
          title={`${t.label} (${t.key})`}
          onClick={() => set({ tool: t.tool, draftPoints: [], selection: null })}
        >
          <span className="tool-icon">{t.icon}</span>
          <span className="tool-label">{t.label}</span>
        </button>
      ))}
      <button title="Create a room from its inside width × length" onClick={() => setRectRoom(true)}>
        ▢ Rectangular room…
      </button>
      <div className="toolbar-sep" />
      {tool === 'wall' && (
        <label className="mini-field" title="Thickness of new walls">
          Wall
          <input type="number" min={1} value={wallThickness} onChange={(e) => set({ wallThickness: Math.max(1, Number(e.target.value)) })} />
          cm
        </label>
      )}
      <label className="mini-field" title="Snap step">
        Snap
        <select value={gridStep} onChange={(e) => set({ gridStep: Number(e.target.value) })}>
          <option value={1}>1 cm</option>
          <option value={5}>5 cm</option>
          <option value={10}>10 cm</option>
        </select>
      </label>
      <label className="check">
        <input type="checkbox" checked={showClearance} onChange={(e) => set({ showClearance: e.target.checked })} /> Clearance
      </label>
      <label className="check" title="Centerline length of each wall">
        <input type="checkbox" checked={showDimensions} onChange={(e) => set({ showDimensions: e.target.checked })} /> All wall lengths
      </label>
      <button title="Zoom to fit (F)" onClick={() => set({ fitNonce: fitNonce + 1 })}>
        ⤢ Fit
      </button>
      {rectRoom && <RectRoomDialog onClose={() => setRectRoom(false)} />}
    </div>
  )
}
