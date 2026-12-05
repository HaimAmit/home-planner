import type Konva from 'konva'
import { useEffect, useRef } from 'react'
import { Circle, Group, Label, Line, Tag, Text, Transformer } from 'react-konva'
import type { Guide } from '../geometry/guides'
import { snapPoint } from '../geometry/snap'
import { add, dist, mul } from '../geometry/vec'
import { doorGeometry, doorSideDistances } from '../geometry/walls'
import type { Blueprint, Door, Pt, Wall } from '../model/types'
import { updateItem, moveJoint } from '../store/actions'
import { useDoc } from '../store/docStore'
import { useEditor } from '../store/editorStore'
import { usePalette } from '../theme/theme'
import { flat } from './util'

export function DimensionLabel({ at, text, scale }: { at: Pt; text: string; scale: number }) {
  const pal = usePalette()
  const fs = 11 / scale
  return (
    <Label x={at.x} y={at.y} listening={false}>
      <Tag fill={pal.labelBg} stroke={pal.accent} strokeWidth={1 / scale} cornerRadius={3 / scale} pointerDirection="none" />
      <Text text={text} fontSize={fs} padding={3 / scale} fill={pal.accentText} offsetX={0} />
    </Label>
  )
}

export function Guides({ guides, scale }: { guides: Guide[]; scale: number }) {
  const pal = usePalette()
  return (
    <>
      {guides.map((g, i) => {
        const mid = mul(add(g.from, g.to), 0.5)
        return (
          <Group key={i} listening={false}>
            <Line points={flat([g.from, g.to])} stroke={pal.accent} strokeWidth={1 / scale} dash={[4 / scale, 3 / scale]} />
            <Circle x={g.to.x} y={g.to.y} radius={2.5 / scale} fill={pal.accent} />
            <DimensionLabel at={{ x: mid.x - 14 / scale, y: mid.y - 8 / scale }} text={`${Math.round(g.distance)}`} scale={scale} />
          </Group>
        )
      })}
    </>
  )
}

export function ItemTransformer({ itemId }: { itemId: string | null }) {
  const pal = usePalette()
  const ref = useRef<Konva.Transformer>(null)
  const items = useDoc((s) => s.layouts)
  useEffect(() => {
    const tr = ref.current
    if (!tr) return
    const node = itemId ? tr.getStage()?.findOne(`#${itemId}`) : null
    tr.nodes(node ? [node] : [])
    tr.getLayer()?.batchDraw()
  }, [itemId, items])
  if (!itemId) return null
  return (
    <Transformer
      ref={ref}
      resizeEnabled={false}
      rotateEnabled
      rotationSnaps={[0, 45, 90, 135, 180, 225, 270, 315]}
      rotationSnapTolerance={6}
      rotateAnchorOffset={28}
      anchorSize={12}
      borderStroke={pal.accent}
      anchorStroke={pal.accent}
      onTransformStart={() => useDoc.getState().beginGesture()}
      onTransform={(e) => {
        const node = e.target
        updateItem(itemId, { rotation: Math.round(node.rotation() * 10) / 10, x: node.x(), y: node.y() }, true)
      }}
    />
  )
}

/** Endpoint handles of the selected wall; dragging moves the joint so connected walls follow. */
export function WallHandles({ blueprint, wallId, scale }: { blueprint: Blueprint; wallId: string; scale: number }) {
  const pal = usePalette()
  const wall = blueprint.walls.find((w) => w.id === wallId)
  const gridStep = useEditor((s) => s.gridStep)
  if (!wall) return null
  return (
    <>
      {(['a', 'b'] as const).map((end) => (
        <Circle
          key={end}
          x={wall[end].x}
          y={wall[end].y}
          radius={7 / scale}
          fill={pal.handleFill}
          stroke={pal.accent}
          strokeWidth={2 / scale}
          draggable
          onDragStart={(e) => {
            e.cancelBubble = true
            useDoc.getState().beginGesture()
          }}
          onDragMove={(e) => {
            e.cancelBubble = true
            const cur = useDoc.getState().home?.blueprint.walls.find((w) => w.id === wallId)
            if (!cur) return
            const moving = cur[end]
            const others = blueprint.walls.flatMap((w) => [w.a, w.b]).filter((p) => dist(p, moving) > 0.5)
            const p = snapPoint(e.target.position(), { vertices: others, threshold: 10 / scale, gridStep })
            e.target.position(p)
            useDoc.getState().applyLive((d) => moveJoint(d, moving, p))
          }}
          onDragEnd={(e) => {
            e.cancelBubble = true
          }}
        />
      ))}
    </>
  )
}

export function RoomHandles({ blueprint, roomId, scale }: { blueprint: Blueprint; roomId: string; scale: number }) {
  const pal = usePalette()
  const room = blueprint.rooms.find((r) => r.id === roomId)
  const gridStep = useEditor((s) => s.gridStep)
  if (!room) return null
  const vertices = blueprint.walls.flatMap((w) => [w.a, w.b])
  return (
    <>
      {room.polygon.map((p, i) => (
        <Circle
          key={i}
          x={p.x}
          y={p.y}
          radius={6 / scale}
          fill={pal.handleFill}
          stroke={pal.accent}
          strokeWidth={2 / scale}
          draggable
          onDragStart={(e) => {
            e.cancelBubble = true
            useDoc.getState().beginGesture()
          }}
          onDragMove={(e) => {
            e.cancelBubble = true
            const q = snapPoint(e.target.position(), { vertices, threshold: 10 / scale, gridStep })
            e.target.position(q)
            useDoc.getState().applyLive((d) => {
              const r = d.home?.blueprint.rooms.find((x) => x.id === roomId)
              if (r) r.polygon[i] = q
            })
          }}
          onDragEnd={(e) => {
            e.cancelBubble = true
          }}
        />
      ))}
    </>
  )
}

export function Draft({
  points,
  cursor,
  tool,
  thickness,
  scale,
  buffer,
}: {
  points: Pt[]
  cursor: Pt | null
  tool: string
  thickness: number
  scale: number
  buffer: string
}) {
  const pal = usePalette()
  const last = points[points.length - 1]
  const all = cursor ? [...points, cursor] : points
  return (
    <Group listening={false}>
      {tool === 'room' && all.length >= 2 && (
        <Line points={flat(all)} closed={all.length >= 3} fill={pal.accentFaint} stroke={pal.accent} strokeWidth={1.5 / scale} dash={[6 / scale, 4 / scale]} />
      )}
      {tool === 'wall' && last && cursor && (
        <Line points={flat([last, cursor])} stroke={pal.accentSoft} strokeWidth={thickness} lineCap="square" />
      )}
      {points.map((p, i) => (
        <Circle key={i} x={p.x} y={p.y} radius={(i === 0 ? 6 : 4) / scale} fill={i === 0 ? pal.accent : pal.handleFill} stroke={pal.accent} strokeWidth={1.5 / scale} />
      ))}
      {cursor && <Circle x={cursor.x} y={cursor.y} radius={4 / scale} fill={pal.accent} />}
      {cursor && last && (
        <DimensionLabel
          at={{ x: cursor.x + 10 / scale, y: cursor.y + 10 / scale }}
          text={buffer ? `${buffer} cm ⏎` : `${Math.round(dist(last, cursor))} cm`}
          scale={scale}
        />
      )}
    </Group>
  )
}

export function GhostDoor({ door, wall, scale }: { door: Door; wall: Wall; scale: number }) {
  const pal = usePalette()
  const g = doorGeometry(door, wall)
  return (
    <Group listening={false} opacity={0.7}>
      <Line points={flat(g.gap)} closed fill={pal.accentSoft} />
      <Line points={flat(g.sector)} closed fill={pal.accentFaint} />
      <Line points={flat(g.arc)} stroke={pal.accent} strokeWidth={1 / scale} dash={[4 / scale, 3 / scale]} />
      <Line points={flat([g.hinge, g.openTip])} stroke={pal.accent} strokeWidth={3 / scale} lineCap="round" />
    </Group>
  )
}

/** Dimension lines from each edge of the door opening to the corner on that side. */
export function DoorDistances({ door, wall, walls, scale }: { door: Door; wall: Wall; walls: Wall[]; scale: number }) {
  const pal = usePalette()
  const { start, end } = doorSideDistances(door, wall, walls)
  const tick = 5 / scale
  const u = wall.b.x === wall.a.x && wall.b.y === wall.a.y ? { x: 1, y: 0 } : { x: wall.b.x - wall.a.x, y: wall.b.y - wall.a.y }
  const l = Math.hypot(u.x, u.y)
  const n = { x: -u.y / l, y: u.x / l }
  return (
    <Group listening={false}>
      {[start, end].map((s, i) => {
        if (s.distance < 0.5) return null
        const off = mul(n, door.side * 12 / scale)
        const a = add(s.from, off)
        const b = add(s.to, off)
        const mid = mul(add(a, b), 0.5)
        return (
          <Group key={i}>
            <Line points={flat([a, b])} stroke={pal.measure} strokeWidth={1.2 / scale} />
            <Line points={flat([add(a, mul(n, tick)), add(a, mul(n, -tick))])} stroke={pal.measure} strokeWidth={1.2 / scale} />
            <Line points={flat([add(b, mul(n, tick)), add(b, mul(n, -tick))])} stroke={pal.measure} strokeWidth={1.2 / scale} />
            <OrangeLabel at={add(mid, mul(n, door.side * 10 / scale))} text={`${Math.round(s.distance)} cm`} scale={scale} />
          </Group>
        )
      })}
    </Group>
  )
}

function OrangeLabel({ at, text, scale }: { at: Pt; text: string; scale: number }) {
  const pal = usePalette()
  const fs = 12 / scale
  const w = (text.length * 7 + 8) / scale
  return (
    <Label x={at.x - w / 2} y={at.y - fs * 0.8} listening={false}>
      <Tag fill={pal.measureBg} stroke={pal.measure} strokeWidth={1 / scale} cornerRadius={3 / scale} />
      <Text text={text} fontSize={fs} padding={3 / scale} fill={pal.measureText} fontStyle="bold" />
    </Label>
  )
}
