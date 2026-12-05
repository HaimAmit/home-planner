import type Konva from 'konva'
import { Group, Line, Text } from 'react-konva'
import { doorGeometry, snapDoorOffset, solidWallPolygons, wallDir, wallLength } from '../geometry/walls'
import { add, mul, perp, polygonArea, polygonCentroid, projectOnSeg } from '../geometry/vec'
import type { Blueprint } from '../model/types'
import { formatArea } from '../model/units'
import { useDoc } from '../store/docStore'
import { useEditor } from '../store/editorStore'
import { usePalette } from '../theme/theme'
import { flat } from './util'

const roomSize = (poly: { x: number; y: number }[]) => {
  if (poly.length !== 4) return ''
  const axisAligned = poly.every((p, i) => {
    const q = poly[(i + 1) % 4]
    return Math.abs(p.x - q.x) < 0.01 || Math.abs(p.y - q.y) < 0.01
  })
  if (!axisAligned) return ''
  const xs = poly.map((p) => p.x)
  const ys = poly.map((p) => p.y)
  return `${Math.round(Math.max(...xs) - Math.min(...xs))} × ${Math.round(Math.max(...ys) - Math.min(...ys))} · `
}

const useSelectable = () => {
  const tool = useEditor((s) => s.tool)
  const set = useEditor((s) => s.set)
  return (sel: NonNullable<ReturnType<typeof useEditor.getState>['selection']>) =>
    (e: Konva.KonvaEventObject<Event>) => {
      if (tool !== 'select') return
      e.cancelBubble = true
      set({ selection: sel })
    }
}

export function Rooms({ blueprint, scale }: { blueprint: Blueprint; scale: number }) {
  const selection = useEditor((s) => s.selection)
  const select = useSelectable()
  const pal = usePalette()
  return (
    <>
      {blueprint.rooms.map((r) => {
        const selected = selection?.kind === 'room' && selection.id === r.id
        return (
          <Group key={r.id}>
            <Line
              points={flat(r.polygon)}
              closed
              fill={r.color}
              opacity={selected ? Math.min(1, pal.roomOpacity + 0.15) : pal.roomOpacity}
              stroke={selected ? pal.accent : undefined}
              strokeWidth={2 / scale}
              onClick={select({ kind: 'room', id: r.id })}
              onTap={select({ kind: 'room', id: r.id })}
            />
          </Group>
        )
      })}
    </>
  )
}

export function RoomLabels({ blueprint, scale }: { blueprint: Blueprint; scale: number }) {
  const fs = 13 / scale
  const pal = usePalette()
  return (
    <>
      {blueprint.rooms.map((r) => {
        const c = polygonCentroid(r.polygon)
        return (
          <Text
            key={r.id}
            listening={false}
            x={c.x - 200 / scale}
            y={c.y - fs}
            width={400 / scale}
            align="center"
            text={`${r.name}\n${roomSize(r.polygon)}${formatArea(polygonArea(r.polygon))}`}
            fontSize={fs}
            lineHeight={1.2}
            fill={pal.roomLabel}
            fontStyle="bold"
            opacity={0.85}
          />
        )
      })}
    </>
  )
}

export function Walls({ blueprint, scale }: { blueprint: Blueprint; scale: number }) {
  const selection = useEditor((s) => s.selection)
  const showDims = useEditor((s) => s.showDimensions)
  const pal = usePalette()
  const select = useSelectable()
  const pieces = solidWallPolygons(blueprint.walls, blueprint.doors)
  return (
    <>
      {pieces.map((p, i) => {
        const selected = selection?.kind === 'wall' && selection.id === p.wallId
        return (
          <Line
            key={`${p.wallId}-${i}`}
            points={flat(p.poly)}
            closed
            fill={selected ? pal.accent : pal.wall}
            onClick={select({ kind: 'wall', id: p.wallId })}
            onTap={select({ kind: 'wall', id: p.wallId })}
          />
        )
      })}
      {blueprint.walls
        .filter((w) => showDims || (selection?.kind === 'wall' && selection.id === w.id))
        .map((w) => {
          const selected = selection?.kind === 'wall' && selection.id === w.id
          const u = wallDir(w)
          const n = perp(u)
          const mid = mul(add(w.a, w.b), 0.5)
          const at = add(mid, mul(n, w.thickness / 2 + 10 / scale))
          const deg = (Math.atan2(u.y, u.x) * 180) / Math.PI
          const upright = deg > 90 || deg <= -90 ? deg + 180 : deg
          const fs = (selected ? 13 : 11) / scale
          return (
            <Text
              key={`dim-${w.id}`}
              listening={false}
              x={at.x}
              y={at.y}
              rotation={upright}
              width={200 / scale}
              offsetX={100 / scale}
              offsetY={fs / 2}
              align="center"
              text={selected ? `${Math.round(wallLength(w))} cm` : `${Math.round(wallLength(w))}`}
              fontSize={fs}
              fontStyle={selected ? 'bold' : 'normal'}
              fill={selected ? pal.accent : pal.wallLabel}
            />
          )
        })}
    </>
  )
}

export function Doors({ blueprint, scale }: { blueprint: Blueprint; scale: number }) {
  const selection = useEditor((s) => s.selection)
  const tool = useEditor((s) => s.tool)
  const select = useSelectable()
  const pal = usePalette()
  const walls = new Map(blueprint.walls.map((w) => [w.id, w]))
  return (
    <>
      {blueprint.doors.map((d) => {
        const wall = walls.get(d.wallId)
        if (!wall) return null
        const g = doorGeometry(d, wall)
        const selected = selection?.kind === 'door' && selection.id === d.id
        const color = selected ? pal.accent : pal.door
        return (
          <Group
            key={d.id}
            draggable={tool === 'select'}
            onClick={select({ kind: 'door', id: d.id })}
            onTap={select({ kind: 'door', id: d.id })}
            onDragStart={(e) => {
              e.cancelBubble = true
              useDoc.getState().beginGesture()
              useEditor.getState().set({ selection: { kind: 'door', id: d.id } })
            }}
            onDragMove={(e) => {
              e.cancelBubble = true
              const node = e.target
              const pointer = node.getStage()?.getRelativePointerPosition()
              node.position({ x: 0, y: 0 })
              if (!pointer) return
              const along = projectOnSeg(pointer, wall.a, wall.b)
              const offset = snapDoorOffset(d, wall, blueprint.walls, along - d.width / 2, useEditor.getState().gridStep)
              useDoc.getState().applyLive((s) => {
                const door = s.home?.blueprint.doors.find((x) => x.id === d.id)
                if (door) door.offset = offset
              })
            }}
            onDragEnd={(e) => {
              e.cancelBubble = true
              e.target.position({ x: 0, y: 0 })
            }}
          >
            <Line points={flat(g.sector)} closed fill={selected ? pal.accentFaint : pal.doorSector} />
            <Line points={flat(g.arc)} stroke={color} strokeWidth={1 / scale} dash={[4 / scale, 3 / scale]} />
            <Line points={flat([g.hinge, g.openTip])} stroke={color} strokeWidth={3 / scale} lineCap="round" />
          </Group>
        )
      })}
    </>
  )
}
