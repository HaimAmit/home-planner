import { Shape } from 'react-konva'
import type { View } from '../store/editorStore'

export function Grid({ width, height, view }: { width: number; height: number; view: View }) {
  return (
    <Shape
      listening={false}
      sceneFunc={(konvaCtx) => {
        const ctx = konvaCtx._context
        const s = view.scale
        const x0 = -view.x / s
        const y0 = -view.y / s
        const x1 = x0 + width / s
        const y1 = y0 + height / s
        const lines = (step: number, color: string) => {
          ctx.beginPath()
          for (let x = Math.floor(x0 / step) * step; x <= x1; x += step) {
            ctx.moveTo(x, y0)
            ctx.lineTo(x, y1)
          }
          for (let y = Math.floor(y0 / step) * step; y <= y1; y += step) {
            ctx.moveTo(x0, y)
            ctx.lineTo(x1, y)
          }
          ctx.strokeStyle = color
          ctx.lineWidth = 1 / s
          ctx.stroke()
        }
        if (10 * s >= 6) lines(10, '#eef1f5')
        if (100 * s >= 6) lines(100, '#d9dfe7')
        else lines(1000, '#d9dfe7')
      }}
    />
  )
}
