import { jsPDF } from 'jspdf'
import type Konva from 'konva'
import { buildGeometries } from '../geometry/collision'
import { shapeSummary } from '../geometry/shapes'
import { wallPolygon } from '../geometry/walls'
import { aabbOf, type AABB } from '../geometry/vec'
import type { Pt } from '../model/types'
import { useDoc } from '../store/docStore'
import { useEditor } from '../store/editorStore'
import { useTheme } from '../theme/theme'

const contentBounds = (): AABB | null => {
  const { home, layouts, library } = useDoc.getState()
  const layout = layouts.find((l) => l.id === useEditor.getState().activeLayoutId)
  if (!home) return null
  const pts: Pt[] = []
  home.blueprint.walls.forEach((w) => pts.push(...wallPolygon(w)))
  home.blueprint.rooms.forEach((r) => pts.push(...r.polygon))
  buildGeometries(layout?.items ?? [], new Map(library.map((d) => [d.id, d]))).forEach((g) =>
    pts.push(...g.outline, ...g.clearance.flatMap((c) => c.poly)),
  )
  if (!pts.length) return null
  const b = aabbOf(pts)
  const m = 30
  return { minX: b.minX - m, minY: b.minY - m, maxX: b.maxX + m, maxY: b.maxY + m }
}

/** Renders the plan area at an exact pixels-per-cm, without grid or selection UI. */
const renderPlan = async (stage: Konva.Stage, pxPerCm: number) => {
  const b = contentBounds()
  if (!b) throw new Error('The plan is empty')
  const ed = useEditor.getState()
  const prevSelection = ed.selection
  ed.set({ selection: null })
  useTheme.getState().setForceLight(true)
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null))))
  const hidden = stage.find('.grid, .overlay')
  hidden.forEach((n) => n.visible(false))
  const s = stage.scaleX()
  try {
    const url = stage.toDataURL({
      x: b.minX * s + stage.x(),
      y: b.minY * s + stage.y(),
      width: (b.maxX - b.minX) * s,
      height: (b.maxY - b.minY) * s,
      pixelRatio: pxPerCm / s,
    })
    return { url, bounds: b }
  } finally {
    hidden.forEach((n) => n.visible(true))
    ed.set({ selection: prevSelection })
    useTheme.getState().setForceLight(false)
  }
}

const fileName = (ext: string) => {
  const { home, layouts } = useDoc.getState()
  const layout = layouts.find((l) => l.id === useEditor.getState().activeLayoutId)
  return `${home?.name ?? 'plan'} - ${layout?.name ?? 'layout'}.${ext}`.replace(/[\\/:*?"<>|]/g, '_')
}

const download = (url: string, name: string) => {
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
}

export const exportPng = async (stage: Konva.Stage) => {
  const { url } = await renderPlan(stage, 3)
  download(url, fileName('png'))
}

const SCALES = [20, 25, 50, 75, 100, 150, 200, 250, 500]

export const exportPdf = async (stage: Konva.Stage, paper: 'a4' | 'a3') => {
  const b = contentBounds()
  if (!b) throw new Error('The plan is empty')
  const [pw, ph] = paper === 'a4' ? [297, 210] : [420, 297]
  const margin = 12
  const header = 14
  const wCm = b.maxX - b.minX
  const hCm = b.maxY - b.minY
  const landscape = wCm >= hCm
  const pageW = landscape ? pw : ph
  const pageH = landscape ? ph : pw
  const availW = pageW - margin * 2
  const availH = pageH - margin * 2 - header
  const scale = SCALES.find((k) => (wCm * 10) / k <= availW && (hCm * 10) / k <= availH) ?? SCALES[SCALES.length - 1]
  const mmPerCm = 10 / scale
  const { url } = await renderPlan(stage, Math.min(mmPerCm * 8, 12))

  const pdf = new jsPDF({ orientation: landscape ? 'landscape' : 'portrait', unit: 'mm', format: paper })
  const { home, layouts, library } = useDoc.getState()
  const layout = layouts.find((l) => l.id === useEditor.getState().activeLayoutId)
  pdf.setFontSize(14)
  pdf.text(`${home?.name ?? ''} — ${layout?.name ?? ''}`, margin, margin + 5)
  pdf.setFontSize(9)
  pdf.text(`Scale 1:${scale} (${paper.toUpperCase()}) · all dimensions in cm`, margin, margin + 10)

  const imgW = wCm * mmPerCm
  const imgH = hCm * mmPerCm
  pdf.addImage(url, 'PNG', margin, margin + header, imgW, imgH)

  const barMm = 100 * mmPerCm
  const bx = pageW - margin - barMm
  const by = margin + 6
  pdf.setLineWidth(0.4)
  pdf.line(bx, by, bx + barMm, by)
  pdf.line(bx, by - 1.5, bx, by + 1.5)
  pdf.line(bx + barMm, by - 1.5, bx + barMm, by + 1.5)
  pdf.text('1 m', bx + barMm / 2, by - 2, { align: 'center' })

  const items = buildGeometries(layout?.items ?? [], new Map(library.map((d) => [d.id, d])))
  if (items.length) {
    pdf.addPage(paper, landscape ? 'landscape' : 'portrait')
    pdf.setFontSize(13)
    pdf.text('Objects', margin, margin + 5)
    pdf.setFontSize(9)
    let y = margin + 13
    for (const g of items) {
      if (y > pageH - margin) {
        pdf.addPage(paper, landscape ? 'landscape' : 'portrait')
        y = margin + 5
      }
      pdf.setFillColor(g.item.color || g.def.color)
      pdf.rect(margin, y - 3, 4, 4, 'F')
      pdf.text(`${g.item.label || g.def.name}   ${shapeSummary(g.def.shape)} cm`, margin + 7, y)
      y += 6
    }
  }
  pdf.save(fileName('pdf'))
}
