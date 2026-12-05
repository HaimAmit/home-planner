import { Shape } from 'react-konva'
import type { View } from '../store/editorStore'
import { usePalette } from '../theme/theme'

export function Grid({ width, height, view }: { width: number; height: number; view: View }) {
  const pal = usePalette()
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
        if (10 * s >= 6) lines(10, pal.gridMinor)
        if (100 * s >= 6) lines(100, pal.gridMajor)
        else lines(1000, pal.gridMajor)
      }}
    />
  )
}
