import type { StreamEvent } from '../../shared/types'

export type { Doc, DocKind, Source, RepeatCluster, StreamEvent } from '../../shared/types'

export interface Status {
  llm: boolean
  accessCode: boolean
  hourlyLimit: number
}

const CODE_KEY = 'syllabus-gpt:access-code'
export const accessCode = {
  get: () => localStorage.getItem(CODE_KEY) ?? '',
  set: (code: string) => localStorage.setItem(CODE_KEY, code),
}

export const api = {
  status: (): Promise<Status> => fetch('/api/status').then((r) => r.json()),
  checkCode: (code: string): Promise<{ ok: boolean }> =>
    fetch('/api/check-code', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
    }).then((r) => r.json()),
}

/** POST and read the server's newline-delimited JSON event stream. */
export async function stream(url: string, body: unknown, onEvent: (e: StreamEvent) => void, signal?: AbortSignal): Promise<void> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-access-code': accessCode.get() },
    body: JSON.stringify(body),
    signal,
  })
  if (!res.ok || !res.body) throw new Error(`Server error (${res.status})`)
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    let nl: number
    while ((nl = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, nl).trim()
      buffer = buffer.slice(nl + 1)
      if (line) onEvent(JSON.parse(line))
    }
  }
}
