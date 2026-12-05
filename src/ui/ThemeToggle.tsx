import { useTheme, type ThemePref } from '../theme/theme'

const OPTIONS: { value: ThemePref; icon: string; label: string }[] = [
  { value: 'light', icon: '☀', label: 'Light theme' },
  { value: 'dark', icon: '☾', label: 'Dark theme' },
  { value: 'system', icon: '◐', label: 'Match system theme' },
]

export function ThemeToggle() {
  const pref = useTheme((s) => s.pref)
  const setPref = useTheme((s) => s.setPref)
  return (
    <div className="theme-toggle" role="radiogroup" aria-label="Theme">
      {OPTIONS.map((o) => (
        <button
          key={o.value}
          role="radio"
          aria-checked={pref === o.value}
          title={o.label}
          className={pref === o.value ? 'active' : ''}
          onClick={() => setPref(o.value)}
        >
          {o.icon}
        </button>
      ))}
    </div>
  )
}
