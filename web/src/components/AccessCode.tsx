import { useState } from 'react'
import { api, accessCode } from '../api'

/** Asks for the class access code when the server owner has set one. */
export default function AccessCode({ onValid }: { onValid: () => void }) {
  const [open, setOpen] = useState(false)
  const [code, setCode] = useState('')
  const [error, setError] = useState('')

  if (!open) {
    return (
      <button className="pill warn as-button" onClick={() => setOpen(true)}>
        🔑 Enter access code
      </button>
    )
  }

  return (
    <form
      className="access-form"
      onSubmit={async (e) => {
        e.preventDefault()
        const { ok } = await api.checkCode(code.trim())
        if (!ok) return setError('Wrong code')
        accessCode.set(code.trim())
        onValid()
      }}
    >
      <input autoFocus value={code} onChange={(e) => { setCode(e.target.value); setError('') }} placeholder="Class access code" aria-label="Access code" />
      <button className="primary">Unlock AI</button>
      {error && <span className="access-error">{error}</span>}
    </form>
  )
}
