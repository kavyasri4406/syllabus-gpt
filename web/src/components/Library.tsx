import { useState } from 'react'
import type { DocKind } from '../api'
import { countChunks } from '../../../shared/search'
import type { Library as Lib } from '../library'

const KINDS: { id: DocKind; label: string; hint: string }[] = [
  { id: 'syllabus', label: 'Syllabus', hint: 'Units and topics' },
  { id: 'paper', label: 'Past paper', hint: 'Old exam questions' },
  { id: 'notes', label: 'Notes', hint: 'Lecture notes, textbook chapters' },
]

export default function Library({ lib, onSubject }: { lib: Lib; onSubject: (s: string) => void }) {
  const [subject, setSubject] = useState(lib.subjects[0] ?? '')
  const [kind, setKind] = useState<DocKind>('syllabus')
  const [files, setFiles] = useState<File[]>([])
  const [results, setResults] = useState<{ name: string; ok: boolean; detail: string }[]>([])
  const [busy, setBusy] = useState(false)
  const [drag, setDrag] = useState(false)

  async function uploadAll() {
    const s = subject.trim()
    if (!s || files.length === 0) return
    setBusy(true)
    setResults(await lib.addFiles(files, s, kind))
    setFiles([])
    setBusy(false)
    onSubject(s)
  }

  const docs = lib.docs ?? []
  const grouped = lib.subjects.map((s) => ({ subject: s, docs: docs.filter((d) => d.subject === s) }))

  return (
    <div className="library">
      <div className="card upload">
        <h2>Add materials</h2>
        <div className="upload-grid">
          <label>
            Subject
            <input list="subjects" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="e.g. Operating Systems" />
            <datalist id="subjects">
              {lib.subjects.map((s) => <option key={s} value={s} />)}
            </datalist>
          </label>
          <div className="kind-picker" role="radiogroup" aria-label="Type">
            {KINDS.map((k) => (
              <button key={k.id} role="radio" aria-checked={kind === k.id} className={kind === k.id ? 'selected' : ''} onClick={() => setKind(k.id)}>
                <strong>{k.label}</strong>
                <small>{k.hint}</small>
              </button>
            ))}
          </div>
        </div>
        <label
          className={`dropzone ${drag ? 'drag' : ''}`}
          onDragOver={(e) => { e.preventDefault(); setDrag(true) }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); setFiles([...e.dataTransfer.files]) }}
        >
          <input type="file" multiple accept=".pdf,.txt,.md" onChange={(e) => setFiles([...(e.target.files ?? [])])} />
          <span className="drop-icon">📄</span>
          {files.length ? files.map((f) => f.name).join(', ') : 'Drop PDF or text files here, or click to choose'}
        </label>
        <div className="row">
          <button className="primary" disabled={busy || !files.length || !subject.trim()} onClick={uploadAll}>
            {busy ? 'Reading files…' : `Add ${files.length || ''} file${files.length === 1 ? '' : 's'}`}
          </button>
          {!lib.subjects.length && <button onClick={() => lib.loadSample().then((s) => s && onSubject(s))}>Try the sample course</button>}
        </div>
        {results.length > 0 && (
          <ul className="upload-result">
            {results.map((r) => (
              <li key={r.name} className={r.ok ? 'ok' : 'bad'}>{r.ok ? '✓' : '✗'} {r.name}: {r.detail}</li>
            ))}
          </ul>
        )}
      </div>

      {grouped.map((g) => (
        <div key={g.subject} className="card">
          <div className="subject-head">
            <h3>{g.subject}</h3>
            <button className="link danger" onClick={() => confirm(`Remove all ${g.docs.length} files of ${g.subject} from this browser?`) && lib.removeSubject(g.subject)}>
              Remove subject
            </button>
          </div>
          <div className="table-wrap">
            <table className="doc-table">
              <thead>
                <tr><th>File</th><th>Type</th><th>Pages</th><th>Passages</th><th /></tr>
              </thead>
              <tbody>
                {g.docs.map((d) => (
                  <tr key={d.id}>
                    <td>{d.name}</td>
                    <td><span className={`kind ${d.kind}`}>{KINDS.find((k) => k.id === d.kind)?.label}</span></td>
                    <td>{d.pages.length}</td>
                    <td>{countChunks(d)}</td>
                    <td><button className="link danger" onClick={() => lib.remove(d.id)}>Remove</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </div>
  )
}
