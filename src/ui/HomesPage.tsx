import { useEffect, useRef, useState } from 'react'
import { ThemeToggle } from './ThemeToggle'
import { useNavigate } from 'react-router-dom'
import { downloadBackup, importBackup } from '../firebase/backup'
import { logOut } from '../firebase/firebase'
import { createHome, deleteHome, LOCAL_MODE, listHomes, loadLibrary, renameHome, type HomeSummary } from '../firebase/repo'
import { useDoc } from '../store/docStore'

export function HomesPage({ uid, email }: { uid: string; email: string | null }) {
  const [homes, setHomes] = useState<HomeSummary[] | null>(null)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const navigate = useNavigate()

  const importFile = async (file: File) => {
    setBusy(true)
    try {
      const count = await importBackup(uid, JSON.parse(await file.text()))
      useDoc.getState().loadLibrary(await loadLibrary(uid))
      await refresh()
      alert(`Imported ${count} home${count === 1 ? '' : 's'}.`)
    } catch (e) {
      alert(`Import failed: ${e instanceof Error ? e.message : e}`)
    } finally {
      setBusy(false)
    }
  }

  const refresh = () => listHomes(uid).then(setHomes)
  useEffect(() => {
    void refresh()
  }, [uid])

  const create = async () => {
    const id = await createHome(uid, name.trim() || 'My home')
    navigate(`/home/${id}`)
  }

  return (
    <div className="homes-page">
      <header className="homes-header">
        <h1>🏠 Home Planner</h1>
        <span className="muted">{email}</span>
        <ThemeToggle />
        <button onClick={() => void downloadBackup(uid)}>Export backup</button>
        <button disabled={busy} onClick={() => fileInput.current?.click()}>
          {busy ? 'Importing…' : 'Import backup'}
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (f) void importFile(f)
          }}
        />
        {!LOCAL_MODE && <button onClick={() => logOut()}>Sign out</button>}
      </header>
      <form
        className="new-home"
        onSubmit={(e) => {
          e.preventDefault()
          void create()
        }}
      >
        <input placeholder="New home name, e.g. Tel Aviv apartment" value={name} onChange={(e) => setName(e.target.value)} />
        <button className="primary" type="submit">
          Create home
        </button>
      </form>
      {homes === null ? (
        <p className="muted">Loading…</p>
      ) : homes.length === 0 ? (
        <p className="muted">No homes yet. Create one to start drawing its walls.</p>
      ) : (
        <ul className="home-list">
          {homes.map((h) => (
            <li key={h.id}>
              <a onClick={() => navigate(`/home/${h.id}`)}>
                <b>{h.name}</b>
                <small className="muted">{h.updatedAt ? `Edited ${h.updatedAt.toLocaleString()}` : ''}</small>
              </a>
              <button
                onClick={async () => {
                  const n = prompt('Rename home', h.name)
                  if (n?.trim()) {
                    await renameHome(uid, h.id, n.trim())
                    void refresh()
                  }
                }}
              >
                Rename
              </button>
              <button
                className="danger"
                onClick={async () => {
                  if (!confirm(`Delete "${h.name}" with all its layouts? This cannot be undone.`)) return
                  await deleteHome(uid, h.id)
                  void refresh()
                }}
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
