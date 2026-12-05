export const formatCm = (cm: number) => `${Math.round(cm)} cm`

export const formatArea = (cm2: number) => `${(cm2 / 10000).toFixed(2)} m²`

export const snapTo = (v: number, step: number) => (step > 0 ? Math.round(v / step) * step : v)

export const normDeg = (deg: number) => {
  const r = ((deg % 360) + 360) % 360
  return Math.round(r * 100) / 100
}
