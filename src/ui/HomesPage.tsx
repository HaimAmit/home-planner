import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { logOut } from '../firebase/firebase'
import { createHome, deleteHome, LOCAL_MODE, listHomes, renameHome, type HomeSummary } from '../firebase/repo'

export function HomesPage({ uid, email }: { uid: string; email: string | null }) {
  const [homes, setHomes] = useState<HomeSummary[] | null>(null)
  const [name, setName] = useState('')
  const navigate = useNavigate()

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
