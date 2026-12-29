import { useEffect, useState } from 'react'
import { api, accessCode, type Status } from './api'
import { useLibrary } from './library'
import Landing from './components/Landing'
import Library from './components/Library'
import Ask from './components/Ask'
import Repeats from './components/Repeats'
import Plan from './components/Plan'
import AccessCode from './components/AccessCode'

type Tab = 'ask' | 'repeats' | 'plan' | 'library'

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'ask', label: 'Ask', icon: '💬' },
  { id: 'repeats', label: 'Repeated questions', icon: '🔁' },
  { id: 'plan', label: 'Revision plan', icon: '🗓️' },
  { id: 'library', label: 'Library', icon: '📚' },
]

export default function App() {
  const lib = useLibrary()
  const [tab, setTab] = useState<Tab>('ask')
  const [status, setStatus] = useState<Status | null>(null)
  const [codeOk, setCodeOk] = useState(false)
  const [subject, setSubject] = useState('')
  const [started, setStarted] = useState(false)

  useEffect(() => {
    api.status().then(async (s) => {
      setStatus(s)
      if (!s.accessCode) return setCodeOk(true)
      const saved = accessCode.get()
      if (saved) setCodeOk((await api.checkCode(saved)).ok)
    }).catch(() => setStatus({ llm: false, accessCode: false, hourlyLimit: 0 }))
  }, [])

  // Keep the selected subject valid as the library changes.
  useEffect(() => {
    if (!lib.subjects.includes(subject)) setSubject(lib.subjects[0] ?? '')
  }, [lib.subjects, subject])

  if (lib.docs === null) return <div className="boot">Loading…</div>

  if (lib.docs.length === 0 && !started) {
    return (
      <Landing
        onStart={() => {
          setStarted(true)
          setTab('library')
        }}
        onSample={async () => {
          const s = await lib.loadSample()
          if (s) setSubject(s)
          setTab('repeats')
        }}
      />
    )
  }

  const aiReady = Boolean(status?.llm) && codeOk

  return (
    <div className="app">
      <header className="topbar">
        <button className="brand" onClick={() => setTab('ask')}>
          <img src="/favicon.svg" alt="" width={30} height={30} />
          <span>SyllabusGPT</span>
        </button>
        <div className="topbar-right">
          {lib.subjects.length > 0 && (
            <select className="subject-select" value={subject} onChange={(e) => setSubject(e.target.value)} aria-label="Subject">
              {lib.subjects.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          )}
          {status && !status.llm && <span className="pill warn" title="The server has no Claude credentials, so answers show matching passages only">Search only</span>}
          {status?.llm && !codeOk && <AccessCode onValid={() => setCodeOk(true)} />}
          {aiReady && <span className="pill ok">AI on</span>}
        </div>
      </header>

      <nav className="tabs">
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? 'active' : ''} onClick={() => setTab(t.id)}>
            <span aria-hidden>{t.icon}</span> {t.label}
          </button>
        ))}
      </nav>

      <main>
        {lib.docs.length === 0 && tab !== 'library' ? (
          <div className="card empty">
            <h2>Your library is empty</h2>
            <p>Add your syllabus, past papers and notes to start.</p>
            <div className="row center">
              <button className="primary" onClick={() => setTab('library')}>Add materials</button>
              <button onClick={() => lib.loadSample().then((s) => s && setSubject(s))}>Try the sample course</button>
            </div>
          </div>
        ) : (
          <>
            {tab === 'ask' && <Ask lib={lib} subject={subject} aiReady={aiReady} status={status} />}
            {tab === 'repeats' && <Repeats lib={lib} subject={subject} />}
            {tab === 'plan' && <Plan lib={lib} subject={subject} aiReady={aiReady} status={status} />}
            {tab === 'library' && <Library lib={lib} onSubject={setSubject} />}
          </>
        )}
      </main>

      <footer className="footer">
        Your files stay in this browser. Only the passages that match your question are sent to the AI.
      </footer>
    </div>
  )
}
