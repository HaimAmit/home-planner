import { useEffect, useState } from 'react'

/** Commits on blur/Enter so typing a number doesn't create one undo step per keystroke. */
export function NumField({
  label,
  value,
  onCommit,
  min,
  step = 1,
}: {
  label: string
  value: number
  onCommit: (v: number) => void
  min?: number
  step?: number
}) {
  const [text, setText] = useState(String(round(value)))
  useEffect(() => setText(String(round(value))), [value])
  const commit = () => {
    const v = Number(text)
    if (text.trim() === '' || Number.isNaN(v) || (min !== undefined && v < min)) return setText(String(round(value)))
    if (v !== round(value)) onCommit(v)
  }
  return (
    <label className="field">
      <span>{label}</span>
      <input
        type="number"
        step={step}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
      />
    </label>
  )
}

export function TextField({ label, value, onCommit }: { label: string; value: string; onCommit: (v: string) => void }) {
  const [text, setText] = useState(value)
  useEffect(() => setText(value), [value])
  return (
    <label className="field">
      <span>{label}</span>
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => text !== value && onCommit(text)}
        onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
      />
    </label>
  )
}

const round = (v: number) => Math.round(v * 10) / 10
