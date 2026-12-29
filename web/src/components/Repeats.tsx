import { useMemo, useState } from 'react'
import { findRepeats } from '../../../shared/repeats'
import type { Library } from '../library'

export default function Repeats({ lib, subject }: { lib: Library; subject: string }) {
  const [open, setOpen] = useState<number | null>(null)
  const papers = useMemo(() => (lib.docs ?? []).filter((d) => d.subject === subject && d.kind === 'paper'), [lib.docs, subject])
  const clusters = useMemo(() => findRepeats(papers), [papers])

  if (papers.length < 2) {
    return (
      <div className="card empty">
        <h2>Add at least 2 past papers</h2>
        <p>
          {papers.length === 0 ? 'No past papers' : 'Only 1 past paper'} for {subject} so far. Add more in the Library, with the type set to “Past
          paper”.
        </p>
      </div>
    )
  }

  return (
    <div className="repeats">
      <div className="stats">
        <div className="stat"><strong>{papers.length}</strong><span>past papers</span></div>
        <div className="stat"><strong>{clusters.length}</strong><span>repeated questions</span></div>
        <div className="stat"><strong>{clusters.filter((c) => c.papers === papers.length).length}</strong><span>in every paper</span></div>
      </div>
      <p className="hint">Questions are matched by topic, so different wordings of the same question count together. Click one to see every version.</p>
      {clusters.length === 0 && <div className="card">No question appears in more than one paper yet.</div>}
      <ol className="cluster-list">
        {clusters.map((c, i) => (
          <li key={i} className={`card cluster ${open === i ? 'open' : ''}`} onClick={() => setOpen(open === i ? null : i)}>
            <div className="cluster-head">
              <span className="rank">{i + 1}</span>
              <span className="q">{c.question}</span>
              {c.marks && <span className="marks">{c.marks} marks</span>}
              {c.papers === papers.length && <span className="badge-hot">Every paper</span>}
            </div>
            <div className="bar-row">
              <div className="bar"><div style={{ width: `${(c.papers / papers.length) * 100}%` }} /></div>
              <span>{c.papers} of {papers.length} papers</span>
            </div>
            {open === i && (
              <ul className="occurrences">
                {c.occurrences.map((o, j) => (
                  <li key={j}>
                    <span className="file">{o.docName.replace(/\.(txt|md|pdf)$/i, '')}</span> {o.text}
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ol>
    </div>
  )
}
