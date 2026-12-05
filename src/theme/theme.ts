import { create } from 'zustand'

export type ThemePref = 'light' | 'dark' | 'system'
export type ResolvedTheme = 'light' | 'dark'

const KEY = 'home-planner-theme'
const media = window.matchMedia('(prefers-color-scheme: dark)')

const readPref = (): ThemePref => {
  const v = localStorage.getItem(KEY)
  return v === 'light' || v === 'dark' ? v : 'system'
}

const resolve = (pref: ThemePref): ResolvedTheme => (pref === 'system' ? (media.matches ? 'dark' : 'light') : pref)

interface ThemeState {
  pref: ThemePref
  resolved: ResolvedTheme
  /** Exports are printed on paper, so they render with the light palette whatever the UI theme is. */
  forceLight: boolean
  setPref: (pref: ThemePref) => void
  setForceLight: (v: boolean) => void
}

export const useTheme = create<ThemeState>((set) => ({
  pref: readPref(),
  resolved: resolve(readPref()),
  forceLight: false,
  setPref: (pref) => {
    localStorage.setItem(KEY, pref)
    set({ pref, resolved: resolve(pref) })
  },
  setForceLight: (forceLight) => set({ forceLight }),
}))

media.addEventListener('change', () => {
  const { pref } = useTheme.getState()
  useTheme.setState({ resolved: resolve(pref) })
})

const applyToDocument = (t: ResolvedTheme) => {
  document.documentElement.dataset.theme = t
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'dark' ? '#0b0f17' : '#2563eb')
}
applyToDocument(useTheme.getState().resolved)
useTheme.subscribe((s) => applyToDocument(s.resolved))

export interface Palette {
  canvasBg: string
  gridMinor: string
  gridMajor: string
  wall: string
  wallLabel: string
  roomOpacity: number
  roomLabel: string
  door: string
  doorSector: string
  accent: string
  accentSoft: string
  accentFaint: string
  accentText: string
  labelBg: string
  handleFill: string
  furnitureStroke: string
  furnitureOpacity: number
  furnitureText: string
  frontMark: string
  clearanceFill: string
  clearanceStroke: string
  danger: string
  dangerFill: string
  warning: string
  measure: string
  measureBg: string
  measureText: string
}

const LIGHT: Palette = {
  canvasBg: '#fbfcfd',
  gridMinor: '#eef1f5',
  gridMajor: '#d9dfe7',
  wall: '#3f4652',
  wallLabel: '#64748b',
  roomOpacity: 0.45,
  roomLabel: '#334155',
  door: '#475569',
  doorSector: 'rgba(71,85,105,0.06)',
  accent: '#2563eb',
  accentSoft: 'rgba(37,99,235,0.25)',
  accentFaint: 'rgba(37,99,235,0.1)',
  accentText: '#1d4ed8',
  labelBg: '#ffffff',
  handleFill: '#ffffff',
  furnitureStroke: '#334155',
  furnitureOpacity: 1,
  furnitureText: '#0f172a',
  frontMark: '#1e293b',
  clearanceFill: 'rgba(59,130,246,0.08)',
  clearanceStroke: '#93c5fd',
  danger: '#dc2626',
  dangerFill: 'rgba(220,38,38,0.14)',
  warning: '#f59e0b',
  measure: '#ea580c',
  measureBg: '#fff7ed',
  measureText: '#c2410c',
}

const DARK: Palette = {
  canvasBg: '#0d1117',
  gridMinor: '#151b24',
  gridMajor: '#222b38',
  wall: '#c3ccd8',
  wallLabel: '#8b98a9',
  roomOpacity: 0.26,
  roomLabel: '#e2e8f0',
  door: '#94a3b8',
  doorSector: 'rgba(148,163,184,0.07)',
  accent: '#60a5fa',
  accentSoft: 'rgba(96,165,250,0.3)',
  accentFaint: 'rgba(96,165,250,0.12)',
  accentText: '#bfdbfe',
  labelBg: '#172033',
  handleFill: '#0d1117',
  furnitureStroke: '#0b0f17',
  furnitureOpacity: 0.9,
  furnitureText: '#0f172a',
  frontMark: '#0f172a',
  clearanceFill: 'rgba(96,165,250,0.07)',
  clearanceStroke: '#3b82f6',
  danger: '#f87171',
  dangerFill: 'rgba(248,113,113,0.16)',
  warning: '#fbbf24',
  measure: '#fb923c',
  measureBg: '#2a1709',
  measureText: '#fdba74',
}

export const usePalette = (): Palette => useTheme((s) => (s.resolved === 'dark' && !s.forceLight ? DARK : LIGHT))
