import { onAuthStateChanged, type User } from 'firebase/auth'
import { ThemeToggle } from './ui/ThemeToggle'
import { useCallback, useEffect, useRef, useState } from 'react'
import { HashRouter, Route, Routes } from 'react-router-dom'
import { startAutosave } from './firebase/autosave'
import { auth, signIn } from './firebase/firebase'
import { LOCAL_MODE, loadLibrary } from './firebase/repo'
import { useDoc } from './store/docStore'
import { EditorPage } from './ui/EditorPage'
import { HomesPage } from './ui/HomesPage'

export default function App() {
  const [user, setUser] = useState<Pick<User, 'uid' | 'email'> | null | undefined>(
    LOCAL_MODE ? { uid: 'local', email: 'Local mode (this browser only)' } : undefined,
  )
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const autosave = useRef<ReturnType<typeof startAutosave> | null>(null)

  useEffect(() => (LOCAL_MODE ? undefined : onAuthStateChanged(auth, setUser)), [])

  useEffect(() => {
    if (!user) return
    setReady(false)
    let stopped = false
    loadLibrary(user.uid)
      .then((lib) => {
        if (stopped) return
        useDoc.getState().loadLibrary(lib)
        autosave.current = startAutosave(user.uid)
        setReady(true)
      })
      .catch((e) => setError(e instanceof Error ? e.message : String(e)))
    return () => {
      stopped = true
      autosave.current?.stop()
      autosave.current = null
    }
  }, [user])

  const flush = useCallback(() => autosave.current?.flushNow() ?? Promise.resolve(), [])

  if (user === undefined) return <div className="center-page">Loading…</div>
  if (!user)
    return (
      <div className="center-page login">
        <h1>🏠 Home Planner</h1>
        <p className="muted">Draw your home, design your furniture, try layouts.</p>
        <button className="primary" onClick={() => signIn().catch((e) => setError(String(e)))}>
          Sign in with Google
        </button>
        {error && <p className="error">{error}</p>}
        <ThemeToggle />
      </div>
    )
  if (error) return <div className="center-page error">{error}</div>
  if (!ready) return <div className="center-page">Loading your library…</div>

  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<HomesPage uid={user.uid} email={user.email} />} />
        <Route path="/home/:homeId" element={<EditorPage uid={user.uid} flush={flush} />} />
      </Routes>
    </HashRouter>
  )
}
