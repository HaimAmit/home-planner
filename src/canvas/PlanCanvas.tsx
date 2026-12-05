import type Konva from 'konva'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Layer, Stage } from 'react-konva'
import { analyzeLayout, buildGeometries } from '../geometry/collision'
import { distanceGuides } from '../geometry/guides'
import { snapPoint } from '../geometry/snap'
import { doorCandidate, solidWallPolygons } from '../geometry/walls'
import { aabbOf, add, dist, mul, norm, sub } from '../geometry/vec'
import { newId } from '../model/ids'
import type { Pt } from '../model/types'
import { activeLayout, addItem, deleteSelection, duplicateItem, updateItem } from '../store/actions'
import { useDoc } from '../store/docStore'
import { useEditor, type Tool } from '../store/editorStore'
import { Doors, RoomLabels, Rooms, Walls } from './BlueprintShapes'
import { ClearanceZones, FurnitureItems } from './Furniture'
import { Grid } from './Grid'
import { DoorDistances, Draft, GhostDoor, Guides, ItemTransformer, RoomHandles, WallHandles } from './Overlay'
import { stageRef } from './stageRef'

const ROOM_COLORS = ['#fde68a', '#bfdbfe', '#bbf7d0', '#fecaca', '#ddd6fe', '#fed7aa', '#e9d5ff']
export const LIBRARY_MIME = 'application/x-home-planner-def'

export function PlanCanvas() {
  const containerRef = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: 800, height: 600 })
  const [cursor, setCursor] = useState<Pt | null>(null)
  const [buffer, setBuffer] = useState('')
  const [spaceDown, setSpaceDown] = useState(false)
  const shiftRef = useRef(false)

  const home = useDoc((s) => s.home)
  const layouts = useDoc((s) => s.layouts)
  const library = useDoc((s) => s.library)
  const { tool, view, selection, activeLayoutId, draftPoints, wallThickness, gridStep, fitNonce, set } = useEditor()

  const blueprint = home?.blueprint
  const layout = layouts.find((l) => l.id === activeLayoutId)
  const defs = useMemo(() => new Map(library.map((d) => [d.id, d])), [library])
  const geoms = useMemo(() => buildGeometries(layout?.items ?? [], defs), [layout, defs])
  const conflicts = useMemo(() => (blueprint ? analyzeLayout(blueprint, geoms) : []), [blueprint, geoms])
  const wallPolys = useMemo(
    () => (blueprint ? solidWallPolygons(blueprint.walls, blueprint.doors).map((p) => p.poly) : []),
    [blueprint],
  )
  const obstaclesFor = useCallback(
    (itemId: string) => [...wallPolys, ...geoms.filter((g) => g.item.id !== itemId).flatMap((g) => g.parts)],
    [wallPolys, geoms],
  )

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setSize({ width: el.clientWidth, height: el.clientHeight }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const fit = useCallback(() => {
    const pts: Pt[] = []
    blueprint?.walls.forEach((w) => pts.push(w.a, w.b))
    blueprint?.rooms.forEach((r) => pts.push(...r.polygon))
    geoms.forEach((g) => pts.push(...g.outline))
    if (!pts.length) {
      set({ view: { scale: 1, x: 60, y: 60 } })
      return
    }
    const b = aabbOf(pts)
    const pad = 60
    const w = Math.max(b.maxX - b.minX, 100)
    const h = Math.max(b.maxY - b.minY, 100)
    const scale = Math.min((size.width - pad * 2) / w, (size.height - pad * 2) / h, 4)
    set({
      view: {
        scale,
        x: (size.width - w * scale) / 2 - b.minX * scale,
        y: (size.height - h * scale) / 2 - b.minY * scale,
      },
    })
  }, [blueprint, geoms, size, set])

  const fitRef = useRef(fit)
  fitRef.current = fit
  useEffect(() => {
    fitRef.current()
  }, [fitNonce, home?.id, size.width > 0])

  const scale = view.scale

  const snapDraft = useCallback(
    (raw: Pt): Pt => {
      if (!blueprint) return raw
      const from = draftPoints[draftPoints.length - 1]
      const vertices =
        tool === 'room'
          ? [...wallPolys.flat(), ...blueprint.rooms.flatMap((r) => r.polygon), ...draftPoints.slice(0, 1)]
          : [...blueprint.walls.flatMap((w) => [w.a, w.b]), ...draftPoints.slice(0, 1)]
      return snapPoint(raw, {
        vertices,
        threshold: 10 / scale,
        gridStep,
        from,
        angleStep: shiftRef.current || tool === 'room' ? undefined : 15,
      })
    },
    [blueprint, draftPoints, tool, wallPolys, scale, gridStep],
  )

  const finishDraft = useCallback(() => {
    const pts = useEditor.getState().draftPoints
    if (tool === 'room' && pts.length >= 3) createRoom(pts)
    set({ draftPoints: [] })
    setBuffer('')
  }, [tool, set])

  const placePoint = useCallback(
    (p: Pt) => {
      const pts = useEditor.getState().draftPoints
      const first = pts[0]
      const last = pts[pts.length - 1]
      if (last && dist(last, p) < 1) return
      if (tool === 'wall') {
        if (last) {
          const thickness = useEditor.getState().wallThickness
          useDoc.getState().apply((d) => {
            d.home?.blueprint.walls.push({ id: newId(), a: last, b: p, thickness })
          })
        }
        if (pts.length >= 2 && dist(p, first) < 0.5) set({ draftPoints: [] })
        else set({ draftPoints: [...pts, p] })
      } else if (tool === 'room') {
        if (pts.length >= 3 && dist(p, first) < 0.5) {
          createRoom(pts)
          set({ draftPoints: [] })
        } else set({ draftPoints: [...pts, p] })
      }
      setBuffer('')
    },
    [tool, set],
  )

  const placeDoor = (p: Pt) => {
    if (!blueprint) return
    const c = doorCandidate(blueprint.walls, p, 15 / scale, 80, gridStep)
    if (!c) return
    const id = newId()
    useDoc.getState().apply((d) => {
      d.home?.blueprint.doors.push({ ...c.door, id })
    })
    set({ selection: { kind: 'door', id }, tool: 'select' })
  }

  const onStageClick = (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
    const stage = e.target.getStage()
    const p = stage?.getRelativePointerPosition()
    if (!p) return
    if (tool === 'select') {
      if (e.target === stage) set({ selection: null })
      return
    }
    if (tool === 'door') return placeDoor(p)
    placePoint(snapDraft(p))
  }

  const onWheel = (e: Konva.KonvaEventObject<WheelEvent>) => {
    e.evt.preventDefault()
    const stage = e.target.getStage()
    const pointer = stage?.getPointerPosition()
    if (!pointer) return
    const factor = Math.pow(1.0015, -e.evt.deltaY * (e.evt.ctrlKey ? 4 : 1))
    const next = Math.max(0.05, Math.min(20, view.scale * factor))
    const world = { x: (pointer.x - view.x) / view.scale, y: (pointer.y - view.y) / view.scale }
    set({ view: { scale: next, x: pointer.x - world.x * next, y: pointer.y - world.y * next } })
  }

  useEffect(() => {
    const isTyping = (t: EventTarget | null) =>
      t instanceof HTMLElement && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)

    const down = (e: KeyboardEvent) => {
      shiftRef.current = e.shiftKey
      if (isTyping(e.target)) return
      const ed = useEditor.getState()
      const doc = useDoc.getState()
      const mod = e.metaKey || e.ctrlKey
      const drafting = ed.draftPoints.length > 0

      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        if (e.shiftKey) doc.redo()
        else doc.undo()
        return
      }
      if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault()
        doc.redo()
        return
      }
      if (mod && e.key.toLowerCase() === 'd') {
        e.preventDefault()
        if (ed.selection?.kind === 'item') duplicateItem(ed.selection.id)
        return
      }
      if (mod) return

      if (drafting && ed.tool === 'wall' && /^[0-9.]$/.test(e.key)) {
        setBuffer((b) => b + e.key)
        return
      }
      if (e.key === ' ') {
        e.preventDefault()
        setSpaceDown(true)
        return
      }
      if (e.key === 'Escape') {
        if (drafting) finishDraft()
        else ed.set({ selection: null, tool: 'select' })
        return
      }
      if (e.key === 'Enter' && drafting) {
        if (buffer && ed.tool === 'wall' && cursor) {
          const last = ed.draftPoints[ed.draftPoints.length - 1]
          const dir = norm(sub(snapDraft(cursor), last))
          const length = parseFloat(buffer)
          if (length > 0 && (dir.x || dir.y)) placePoint(add(last, mul(dir, length)))
        } else finishDraft()
        return
      }
      if (e.key === 'Backspace' && drafting) {
        if (buffer) setBuffer((b) => b.slice(0, -1))
        return
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        deleteSelection()
        return
      }
      const tools: Record<string, Tool> = { '1': 'select', v: 'select', '2': 'wall', w: 'wall', '3': 'door', d: 'door', '4': 'room', a: 'room' }
      const t = tools[e.key.toLowerCase()]
      if (t) {
        ed.set({ tool: t, draftPoints: [], selection: t === 'select' ? ed.selection : null })
        setBuffer('')
        return
      }
      if (e.key.toLowerCase() === 'f') {
        ed.set({ fitNonce: ed.fitNonce + 1 })
        return
      }
      const sel = ed.selection
      if (sel?.kind !== 'item') return
      const it = activeLayout(doc)?.items.find((i) => i.id === sel.id)
      if (!it) return
      if (e.key.toLowerCase() === 'r') {
        updateItem(it.id, { rotation: it.rotation + (e.shiftKey ? -90 : 90) })
        return
      }
      const step = e.shiftKey ? 10 : 1
      const arrows: Record<string, Pt> = {
        ArrowLeft: { x: -step, y: 0 },
        ArrowRight: { x: step, y: 0 },
        ArrowUp: { x: 0, y: -step },
        ArrowDown: { x: 0, y: step },
      }
      const delta = arrows[e.key]
      if (delta) {
        e.preventDefault()
        updateItem(it.id, { x: it.x + delta.x, y: it.y + delta.y })
      }
    }
    const up = (e: KeyboardEvent) => {
      shiftRef.current = e.shiftKey
      if (e.key === ' ') setSpaceDown(false)
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [buffer, cursor, finishDraft, placePoint, snapDraft])

  const selectedItem = selection?.kind === 'item' ? geoms.find((g) => g.item.id === selection.id) : undefined
  const guides = useMemo(
    () => (selectedItem ? distanceGuides(selectedItem.item, selectedItem.def.shape, obstaclesFor(selectedItem.item.id)) : []),
    [selectedItem, obstaclesFor],
  )

  const onDrop = (e: React.DragEvent) => {
    const defId = e.dataTransfer.getData(LIBRARY_MIME)
    const def = defs.get(defId)
    const stage = stageRef.current
    if (!def || !stage) return
    e.preventDefault()
    stage.setPointersPositions(e.nativeEvent)
    const p = stage.getRelativePointerPosition()
    if (p) addItem(def, { x: Math.round(p.x / gridStep) * gridStep, y: Math.round(p.y / gridStep) * gridStep })
  }

  const ghost = tool === 'door' && cursor && blueprint ? doorCandidate(blueprint.walls, cursor, 15 / scale, 80, gridStep) : null
  const selectedDoor = selection?.kind === 'door' ? blueprint?.doors.find((d) => d.id === selection.id) : undefined
  const selectedDoorWall = selectedDoor && blueprint?.walls.find((w) => w.id === selectedDoor.wallId)

  if (!blueprint) return null
  const drafting = tool === 'wall' || tool === 'room'
  const cursorStyle = spaceDown ? 'grab' : tool === 'select' ? 'default' : 'crosshair'

  return (
    <div
      ref={containerRef}
      className="canvas"
      style={{ cursor: cursorStyle }}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes(LIBRARY_MIME)) e.preventDefault()
      }}
      onDrop={onDrop}
    >
      <Stage
        ref={(s) => {
          stageRef.current = s
        }}
        width={size.width}
        height={size.height}
        scaleX={scale}
        scaleY={scale}
        x={view.x}
        y={view.y}
        draggable={tool === 'select' || spaceDown}
        onDragEnd={(e) => {
          if (e.target === e.target.getStage()) set({ view: { ...view, x: e.target.x(), y: e.target.y() } })
        }}
        onWheel={onWheel}
        onClick={onStageClick}
        onTap={onStageClick}
        onDblClick={() => drafting && finishDraft()}
        onMouseMove={(e) => {
          shiftRef.current = e.evt.shiftKey
          if (!drafting && tool !== 'door') return
          const p = e.target.getStage()?.getRelativePointerPosition()
          if (p) setCursor(drafting ? snapDraft(p) : p)
        }}
        onMouseLeave={() => setCursor(null)}
      >
        <Layer listening={false} name="grid">
          <Grid width={size.width} height={size.height} view={view} />
        </Layer>
        <Layer>
          <Rooms blueprint={blueprint} scale={scale} />
          <ClearanceZones geoms={geoms} conflicts={conflicts} scale={scale} />
          <Walls blueprint={blueprint} scale={scale} />
          <Doors blueprint={blueprint} scale={scale} />
          <FurnitureItems geoms={geoms} conflicts={conflicts} scale={scale} obstaclesFor={obstaclesFor} />
          <RoomLabels blueprint={blueprint} scale={scale} />
        </Layer>
        <Layer name="overlay">
          {tool === 'select' && <Guides guides={guides} scale={scale} />}
          {selection?.kind === 'wall' && tool === 'select' && <WallHandles blueprint={blueprint} wallId={selection.id} scale={scale} />}
          {selection?.kind === 'room' && tool === 'select' && <RoomHandles blueprint={blueprint} roomId={selection.id} scale={scale} />}
          <ItemTransformer itemId={tool === 'select' && selection?.kind === 'item' ? selection.id : null} />
          {ghost && (
            <>
              <GhostDoor door={ghost.door} wall={ghost.wall} scale={scale} />
              <DoorDistances door={ghost.door} wall={ghost.wall} walls={blueprint.walls} scale={scale} />
            </>
          )}
          {!ghost && selectedDoor && selectedDoorWall && (
            <DoorDistances door={selectedDoor} wall={selectedDoorWall} walls={blueprint.walls} scale={scale} />
          )}
          {drafting && (
            <Draft points={draftPoints} cursor={cursor} tool={tool} thickness={wallThickness} scale={scale} buffer={buffer} />
          )}
        </Layer>
      </Stage>
      {drafting && (
        <div className="hint">
          {tool === 'wall'
            ? 'Click to place corners · type a length + Enter for exact walls · Shift = free angle · Enter/Esc/double-click to finish'
            : 'Click room corners (snaps to wall corners) · click the first point or press Enter to close'}
        </div>
      )}
      {tool === 'door' && <div className="hint">Click on a wall to add a door · it opens towards the side of the wall you point at · drag a door along its wall to move it</div>}
    </div>
  )
}

const createRoom = (polygon: Pt[]) => {
  const id = newId()
  useDoc.getState().apply((d) => {
    const rooms = d.home?.blueprint.rooms
    if (!rooms) return
    rooms.push({ id, name: `Room ${rooms.length + 1}`, polygon, color: ROOM_COLORS[rooms.length % ROOM_COLORS.length] })
  })
  useEditor.getState().set({ selection: { kind: 'room', id }, tool: 'select' })
}
