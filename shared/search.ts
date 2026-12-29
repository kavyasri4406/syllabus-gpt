// Chunking and BM25 search over a student's documents. Runs in the browser.
import type { Doc, Source } from './types.js'
import { tokenize, topicTokens } from './text.js'

interface Chunk {
  docId: string
  page: number // 1-based
  text: string
  tokens: string[]
  tf: Map<string, number>
}

const CHUNK_WORDS = 160
const CHUNK_OVERLAP = 40

function chunkDoc(doc: Doc): Chunk[] {
  const out: Chunk[] = []
  doc.pages.forEach((pageText, i) => {
    const words = pageText.split(/\s+/).filter(Boolean)
    for (let start = 0; start < words.length; start += CHUNK_WORDS - CHUNK_OVERLAP) {
      const text = words.slice(start, start + CHUNK_WORDS).join(' ')
      const tokens = tokenize(text)
      const tf = new Map<string, number>()
      for (const t of tokens) tf.set(t, (tf.get(t) ?? 0) + 1)
      out.push({ docId: doc.id, page: i + 1, text, tokens, tf })
      if (start + CHUNK_WORDS >= words.length) break
    }
  })
  return out
}

export function countChunks(doc: Doc): number {
  return chunkDoc(doc).length
}

export class SearchIndex {
  private chunks: Chunk[]
  private docs: Map<string, Doc>
  private docFreq = new Map<string, number>()
  private avgLen = 1

  constructor(docs: Doc[]) {
    this.docs = new Map(docs.map((d) => [d.id, d]))
    this.chunks = docs.flatMap(chunkDoc)
    let total = 0
    for (const c of this.chunks) {
      total += c.tokens.length
      for (const t of c.tf.keys()) this.docFreq.set(t, (this.docFreq.get(t) ?? 0) + 1)
    }
    this.avgLen = this.chunks.length ? total / this.chunks.length : 1
  }

  /** BM25 ranking, optionally limited to one subject. */
  search(query: string, opts: { subject?: string; k?: number } = {}): Source[] {
    const k1 = 1.5
    const b = 0.75
    // Prefer topic words: "explain", "10 marks" etc. match every past paper and drown out the topic.
    const topic = [...topicTokens(query)]
    const qTokens = topic.length ? topic : [...new Set(tokenize(query))]
    if (qTokens.length === 0) return []
    const n = this.chunks.length
    const hits: { chunk: Chunk; doc: Doc; score: number }[] = []
    for (const chunk of this.chunks) {
      const doc = this.docs.get(chunk.docId)!
      if (opts.subject && doc.subject !== opts.subject) continue
      let score = 0
      for (const q of qTokens) {
        const f = chunk.tf.get(q)
        if (!f) continue
        const df = this.docFreq.get(q) ?? 0
        const idf = Math.log(1 + (n - df + 0.5) / (df + 0.5))
        score += (idf * f * (k1 + 1)) / (f + k1 * (1 - b + (b * chunk.tokens.length) / this.avgLen))
      }
      // Small boost for syllabus text so unit/topic questions find it first.
      if (score > 0 && doc.kind === 'syllabus') score *= 1.1
      if (score > 0) hits.push({ chunk, doc, score })
    }
    hits.sort((x, y) => y.score - x.score)
    return hits.slice(0, opts.k ?? 8).map((h, i) => ({
      id: i + 1,
      docId: h.doc.id,
      file: h.doc.name,
      kind: h.doc.kind,
      subject: h.doc.subject,
      page: h.chunk.page,
      text: h.chunk.text,
      score: Number(h.score.toFixed(2)),
    }))
  }
}
