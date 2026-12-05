import type Konva from 'konva'
import { Ellipse, Group, Line, Rect, Text } from 'react-konva'
import type { Conflict } from '../geometry/collision'
import type { ItemGeometry } from '../geometry/shapes'
import { frontMark, labelBox, outline } from '../geometry/shapes'
import { snapItem } from '../geometry/snap'
import type { Pt, Shape } from '../model/types'
import { updateItem } from '../store/actions'
import { useDoc } from '../store/docStore'
import { useEditor } from '../store/editorStore'
import { usePalette } from '../theme/theme'
import { flat } from './util'

export function ClearanceZones({ geoms, conflicts, scale }: { geoms: ItemGeometry[]; conflicts: Conflict[]; scale: number }) {
  const show = useEditor((s) => s.showClearance)
  const pal = usePalette()
  if (!show) return null
  const blocked = new Set(conflicts.filter((c) => c.zone === 'clearance').map((c) => `${c.itemId}:${c.side}`))
  return (
    <>
      {geoms.flatMap((g) =>
        g.clearance.map((c) => {
          const bad = blocked.has(`${g.item.id}:${c.side}`)
          return (
            <Line
              key={`${g.item.id}-${c.side}`}
              listening={false}
              points={flat(c.poly)}
              closed
              fill={bad ? pal.dangerFill : pal.clearanceFill}
              stroke={bad ? pal.danger : pal.clearanceStroke}
              strokeWidth={1 / scale}
              dash={[5 / scale, 4 / scale]}
            />
          )
        }),
      )}
    </>
  )
}

function Body({ shape, fill, stroke, strokeWidth, opacity }: { shape: Shape; fill: string; stroke: string; strokeWidth: number; opacity: number }) {
  const common = { fill, stroke, strokeWidth, opacity }
  if (shape.kind === 'rect') return <Rect x={-shape.w / 2} y={-shape.d / 2} width={shape.w} height={shape.d} cornerRadius={2} {...common} />
  if (shape.kind === 'round') return <Ellipse radiusX={shape.w / 2} radiusY={shape.d / 2} {...common} />
  return <Line points={flat(outline(shape))} closed {...common} />
}

export function FurnitureItems({
  geoms,
  conflicts,
  scale,
  obstaclesFor,
}: {
  geoms: ItemGeometry[]
  conflicts: Conflict[]
  scale: number
  obstaclesFor: (itemId: string) => Pt[][]
}) {
  const tool = useEditor((s) => s.tool)
  const selection = useEditor((s) => s.selection)
  const gridStep = useEditor((s) => s.gridStep)
  const set = useEditor((s) => s.set)
  const pal = usePalette()
  const hard = new Set(conflicts.filter((c) => c.zone === 'footprint').map((c) => c.itemId))
  const soft = new Set(conflicts.filter((c) => c.zone === 'clearance').map((c) => c.itemId))

  return (
    <>
      {geoms.map(({ item, def }) => {
        const s = def.shape
        const selected = selection?.kind === 'item' && selection.id === item.id
        const stroke = hard.has(item.id) ? pal.danger : soft.has(item.id) ? pal.warning : selected ? pal.accent : pal.furnitureStroke
        const strokeWidth = (hard.has(item.id) || soft.has(item.id) || selected ? 2.5 : 1.2) / scale
        const box = labelBox(s)
        const fs = Math.min(12 / scale, Math.min(box.w, box.d) / 3.2)
        const rad = (item.rotation * Math.PI) / 180
        const labelWidth = Math.max(1, Math.abs(box.w * Math.cos(rad)) + Math.abs(box.d * Math.sin(rad)) - 4 / scale)
        const fill = item.color || def.color
        const label = item.label || def.name
        const select = (e: Konva.KonvaEventObject<Event>) => {
          if (tool !== 'select') return
          e.cancelBubble = true
          set({ selection: { kind: 'item', id: item.id } })
        }
        return (
          <Group
            key={item.id}
            id={item.id}
            x={item.x}
            y={item.y}
            rotation={item.rotation}
            draggable={tool === 'select'}
            onClick={select}
            onTap={select}
            onDragStart={(e) => {
              e.cancelBubble = true
              useDoc.getState().beginGesture()
              set({ selection: { kind: 'item', id: item.id } })
            }}
            onDragMove={(e) => {
              e.cancelBubble = true
              const node = e.target
              const snapped = snapItem(node.position(), s, item.rotation, obstaclesFor(item.id), 12 / scale, gridStep)
              node.position(snapped)
              updateItem(item.id, { x: round(snapped.x), y: round(snapped.y) }, true)
            }}
            onDragEnd={(e) => {
              e.cancelBubble = true
            }}
          >
            <Body shape={s} fill={fill} stroke={stroke} strokeWidth={strokeWidth} opacity={pal.furnitureOpacity} />
            <Line
              listening={false}
              points={flat(frontMark(s))}
              stroke={pal.frontMark}
              opacity={0.55}
              strokeWidth={3 / scale}
              lineCap="round"
            />
            <Text
              listening={false}
              x={box.center.x}
              y={box.center.y}
              rotation={-item.rotation}
              width={labelWidth}
              offsetX={labelWidth / 2}
              offsetY={fs * 0.6}
              align="center"
              text={label}
              fontSize={fs}
              fill={isDark(fill) ? '#f8fafc' : pal.furnitureText}
              wrap="none"
              ellipsis
            />
          </Group>
        )
      })}
    </>
  )
}

const isDark = (hex: string) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex)
  if (!m) return false
  const n = parseInt(m[1], 16)
  const lum = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255
  return lum < 0.55
}

const round = (v: number) => Math.round(v * 10) / 10
