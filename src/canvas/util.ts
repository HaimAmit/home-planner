import type { Pt } from '../model/types'

export const flat = (pts: Pt[]) => pts.flatMap((p) => [p.x, p.y])
