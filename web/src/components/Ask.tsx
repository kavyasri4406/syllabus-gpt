import { useEffect, useRef, useState } from 'react'
import { stream, type Source, type Status } from '../api'
import type { Library } from '../library'
import Markdown from './Markdown'

interface Turn {
  question: string
  answer: string
  sources: Source[]
  notices: string[]
  error?: string
  loading: boolean
}

const SUGGESTIONS = [
  'Which topics are most important for the exam?',
  'Summarise the syllabus unit by unit',
  'Explain the most repeated 10-mark question with a model answer',
  'What should I study first if I only have 2 days?',
]

const KIND_LABEL = { syllabus: 'Syllabus', paper: 'Past paper', notes: 'Notes' }

export default function Ask({ lib, subject, aiReady, status }: { lib: Library; subject: string; aiReady: boolean; status: Status | null }) {
  const [turns, setTurns] = useState<Turn[]>([])
  const [input, setInput] = useState('')
  const [allSubjects, setAllSubjects] = useState(false)
  const [active, setActive] = useState<{ turn: number; id: number } | null>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const abortRef = useRef<AbortController | null>(null)
  const busy = turns.some((t) => t.loading)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [turns.length])

  useEffect(() => () => abortRef.current?.abort(), [])

  async function ask(question: string) {
    question = question.trim()
    if (!question || busy) return
    setInput('')
    const index = turns.length
    const sources = lib.index.search(question, { subject: allSubjects ? undefined : subject, k: 8 })
    setTurns((t) => [...t, { question, answer: '', sources, notices: [], loading: true }])
    const update = (fn: (t: Turn) => Turn) => setTurns((all) => all.map((t, i) => (i === index ? fn(t) : t)))

    if (sources.length === 0) {
      update((t) => ({ ...t, loading: false, notices: ['Nothing in your materials matches that. Try other keywords, or add the relevant notes in the Library.'] }))
      return
    }
    if (!aiReady) {
      const why = !status?.llm
        ? 'AI answers are not set up on this server, so here are the best-matching passages from your materials.'
        : 'Enter the class access code (top right) to get written answers. Meanwhile, here are the best-matching passages.'
      update((t) => ({ ...t, loading: false, notices: [why] }))
      return
    }

    const controller = new AbortController()
    abortRef.current = controller
    try {
      await stream(
        '/api/ask',
        { question, sources },
        (e) => {
          if (e.type === 'text') update((t) => ({ ...t, answer: t.answer + e.text }))
          else if (e.type === 'notice') update((t) => ({ ...t, notices: [...t.notices, e.message] }))
          else if (e.type === 'error') update((t) => ({ ...t, error: e.message }))
        },
        controller.signal,
      )
    } catch (err) {
      if (!controller.signal.aborted) update((t) => ({ ...t, error: err instanceof Error ? err.message : String(err) }))
    }
    update((t) => ({ ...t, loading: false }))
  }

  function cite(turn: number, id: number) {
    setActive({ turn, id })
    document.getElementById(`src-${turn}-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }

  return (
    <div className="ask">
      {turns.length === 0 && (
        <div className="card intro">
          <h2>Ask anything about {subject}</h2>
          <p>Answers come from your own materials, with numbered sources you can click to check.</p>
          <div className="chips">
            {SUGGESTIONS.map((s) => (
              <button key={s} onClick={() => ask(s)}>{s}</button>
            ))}
          </div>
        </div>
      )}

      {turns.map((t, ti) => (
        <section key={ti} className="turn">
          <div className="question">{t.question}</div>
          <div className="turn-body">
            <div className="answer card">
              {t.loading && !t.answer && <div className="thinking">Reading {t.sources.length} passages from your materials…</div>}
              {t.answer && <Markdown text={t.answer} onCite={(id) => cite(ti, id)} />}
              {t.loading && t.answer && <span className="cursor" />}
              {t.notices.map((n) => (
                <div key={n} className="notice">{n}</div>
              ))}
              {t.error && <div className="notice error">{t.error}</div>}
              {!t.loading && t.answer && (
                <div className="answer-actions">
                  <button className="link" onClick={() => navigator.clipboard.writeText(t.answer)}>Copy answer</button>
                </div>
              )}
            </div>
            {t.sources.length > 0 && (
              <aside className="sources">
                <h3>Sources</h3>
                {t.sources.map((s) => {
                  const open = active?.turn === ti && active.id === s.id
                  return (
                    <div key={s.id} id={`src-${ti}-${s.id}`} className={`source ${open ? 'active' : ''}`} onClick={() => setActive(open ? null : { turn: ti, id: s.id })}>
                      <div className="source-head">
                        <span className="num">{s.id}</span>
                        <span className={`kind ${s.kind}`}>{KIND_LABEL[s.kind]}</span>
                        <span className="file" title={s.file}>{s.file}</span>
                        <span className="page">p.{s.page}</span>
                      </div>
                      <p>{open ? s.text : s.text.slice(0, 160) + (s.text.length > 160 ? '…' : '')}</p>
                    </div>
                  )
                })}
              </aside>
            )}
          </div>
        </section>
      ))}
      <div ref={endRef} />

      <form
        className="composer"
        onSubmit={(e) => {
          e.preventDefault()
          ask(input)
        }}
      >
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder={`Ask about ${allSubjects ? 'all subjects' : subject}…`} autoFocus />
        {lib.subjects.length > 1 && (
          <label className="scope">
            <input type="checkbox" checked={allSubjects} onChange={(e) => setAllSubjects(e.target.checked)} /> All subjects
          </label>
        )}
        <button className="primary" disabled={busy || !input.trim()}>{busy ? '…' : 'Ask'}</button>
      </form>
    </div>
  )
}
