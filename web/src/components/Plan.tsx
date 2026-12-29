import { useMemo, useState } from 'react'
import { stream, type Status } from '../api'
import { findRepeats } from '../../../shared/repeats'
import type { Library } from '../library'
import Markdown from './Markdown'

export default function Plan({ lib, subject, aiReady, status }: { lib: Library; subject: string; aiReady: boolean; status: Status | null }) {
  const [days, setDays] = useState(5)
  const [plan, setPlan] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const docs = useMemo(() => (lib.docs ?? []).filter((d) => d.subject === subject), [lib.docs, subject])
  const hasSyllabus = docs.some((d) => d.kind === 'syllabus')
  const paperCount = docs.filter((d) => d.kind === 'paper').length

  async function generate() {
    setPlan('')
    setError('')
    setLoading(true)
    const syllabus = docs
      .filter((d) => d.kind === 'syllabus')
      .map((d) => d.pages.join('\n'))
      .join('\n\n')
      .slice(0, 60000)
    const repeats = findRepeats(docs.filter((d) => d.kind === 'paper'))
      .slice(0, 25)
      .map(({ question, papers, marks }) => ({ question, papers, marks }))
    try {
      await stream('/api/plan', { subject, days, syllabus, repeats }, (e) => {
        if (e.type === 'text') setPlan((p) => p + e.text)
        else if (e.type === 'error' || e.type === 'notice') setError(e.message)
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
    setLoading(false)
  }

  return (
    <div className="plan">
      <div className="card plan-form">
        <h2>Revision plan for {subject}</h2>
        <p>
          Uses {hasSyllabus ? 'your syllabus' : 'no syllabus yet'} and {paperCount} past paper{paperCount === 1 ? '' : 's'}. Topics that repeat get more
          time.
        </p>
        <div className="row">
          <label>
            Days until exam
            <div className="days">
              {[3, 5, 7, 14].map((d) => (
                <button key={d} className={days === d ? 'selected' : ''} onClick={() => setDays(d)}>{d}</button>
              ))}
              <input type="number" min={1} max={30} value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="Custom number of days" />
            </div>
          </label>
          <button className="primary" onClick={generate} disabled={loading || !aiReady || (!hasSyllabus && paperCount === 0)}>
            {loading ? 'Planning…' : plan ? 'Make a new plan' : 'Make my plan'}
          </button>
        </div>
        {!aiReady && (
          <div className="notice">
            {status?.llm ? 'Enter the class access code (top right) to make a plan.' : 'Revision plans need AI, which is not set up on this server yet.'}
          </div>
        )}
      </div>
      {error && <div className="card error">{error}</div>}
      {(plan || loading) && (
        <div className="card plan-output">
          {plan ? <Markdown text={plan} /> : <div className="thinking">Reading your syllabus and past papers…</div>}
          {plan && !loading && (
            <div className="row end">
              <button onClick={() => navigator.clipboard.writeText(plan)}>Copy</button>
              <button onClick={() => window.print()}>Print / save PDF</button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
