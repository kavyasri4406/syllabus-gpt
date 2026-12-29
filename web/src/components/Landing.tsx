import { useState } from 'react'

const FEATURES = [
  {
    icon: '💬',
    title: 'Answers from your notes',
    text: 'Ask anything about your course. Every answer cites the exact file and page it came from, so you can check it.',
  },
  {
    icon: '🔁',
    title: 'Repeated questions',
    text: 'Upload past papers and see which questions come back every year, ranked by how often and how many marks.',
  },
  {
    icon: '🗓️',
    title: 'Revision plan',
    text: 'Tell it how many days are left. Get a day-by-day plan that covers every unit and drills the repeated topics.',
  },
]

const STEPS = ['Upload your syllabus, past papers and notes (PDF or text)', 'Pick a subject and ask a question', 'Revise from cited answers and a plan built for your exam']

export default function Landing({ onStart, onSample }: { onStart: () => void; onSample: () => Promise<void> }) {
  const [loading, setLoading] = useState(false)
  return (
    <div className="landing">
      <header className="landing-nav">
        <div className="brand static">
          <img src="/favicon.svg" alt="" width={30} height={30} />
          <span>SyllabusGPT</span>
        </div>
        <button onClick={onStart}>Open app</button>
      </header>

      <section className="hero">
        <span className="eyebrow">AI study assistant for university exams</span>
        <h1>
          Study from <em>your</em> syllabus,
          <br />
          not the whole internet.
        </h1>
        <p>
          Upload your course syllabus, past question papers and notes. SyllabusGPT answers with citations, finds the questions that repeat every
          year, and plans your revision.
        </p>
        <div className="row center">
          <button className="primary big" onClick={onStart}>Upload my materials</button>
          <button
            className="big"
            disabled={loading}
            onClick={async () => {
              setLoading(true)
              await onSample()
            }}
          >
            {loading ? 'Loading…' : 'Try a sample course'}
          </button>
        </div>
        <small className="privacy">🔒 Files are stored in your browser only. No sign-up.</small>
      </section>

      <section className="features">
        {FEATURES.map((f) => (
          <div key={f.title} className="feature">
            <div className="feature-icon">{f.icon}</div>
            <h3>{f.title}</h3>
            <p>{f.text}</p>
          </div>
        ))}
      </section>

      <section className="steps">
        <h2>How it works</h2>
        <ol>
          {STEPS.map((s, i) => (
            <li key={s}>
              <span>{i + 1}</span>
              {s}
            </li>
          ))}
        </ol>
      </section>

      <footer className="footer">Built with React, TypeScript and Claude · Retrieval-augmented generation over your own files</footer>
    </div>
  )
}
