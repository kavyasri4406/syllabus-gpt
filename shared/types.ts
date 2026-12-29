// Types shared by the web app and the API server.

export type DocKind = 'syllabus' | 'paper' | 'notes'

export interface Doc {
  id: string
  name: string
  subject: string
  kind: DocKind
  pages: string[] // raw text per page
  addedAt: string
}

/** A passage sent to the server as context for an answer. */
export interface Source {
  id: number
  docId: string
  file: string
  kind: DocKind
  subject: string
  page: number
  text: string
  score: number
}

export interface PaperQuestion {
  text: string
  docId: string
  docName: string
  page: number
  marks?: number
}

export interface RepeatCluster {
  question: string // representative wording
  papers: number // distinct papers it appeared in
  occurrences: PaperQuestion[]
  marks?: number // most common marks value
}

export type StreamEvent =
  | { type: 'text'; text: string }
  | { type: 'notice'; message: string }
  | { type: 'error'; message: string }
  | { type: 'done' }
