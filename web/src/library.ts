// The student's library: parsed documents saved in this browser (IndexedDB).
// Files never leave the device; only the passages that match a question are sent to the server.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { get, set } from 'idb-keyval'
import type { Doc, DocKind } from '../../shared/types'
import { SearchIndex } from '../../shared/search'

const KEY = 'syllabus-gpt:docs'

async function parsePdf(file: File): Promise<string[]> {
  const { extractText, getDocumentProxy } = await import('unpdf') // loaded only when a PDF is added
  const pdf = await getDocumentProxy(new Uint8Array(await file.arrayBuffer()))
  const { text } = await extractText(pdf, { mergePages: false })
  return text
}

function splitText(text: string): string[] {
  // A form feed or a line of "---" marks a new page in text files.
  return text
    .split(/\f|^-{3,}\s*$/m)
    .map((p) => p.trim())
    .filter(Boolean)
}

export async function parseFile(file: File): Promise<string[]> {
  const name = file.name.toLowerCase()
  if (name.endsWith('.pdf')) return parsePdf(file)
  if (name.endsWith('.txt') || name.endsWith('.md')) return splitText(await file.text())
  throw new Error('Only PDF, TXT and Markdown files are supported')
}

function newDoc(name: string, subject: string, kind: DocKind, pages: string[]): Doc {
  if (pages.join('').trim().length < 20) throw new Error('No text found. Scanned PDFs need OCR (e.g. Google Drive "Open with Docs") first.')
  return { id: crypto.randomUUID().slice(0, 8), name, subject, kind, pages, addedAt: new Date().toISOString() }
}

export function useLibrary() {
  const [docs, setDocs] = useState<Doc[] | null>(null)

  useEffect(() => {
    get<Doc[]>(KEY).then((d) => setDocs(d ?? []))
  }, [])

  const save = useCallback(async (next: Doc[]) => {
    setDocs(next)
    await set(KEY, next)
  }, [])

  const addFiles = useCallback(
    async (files: File[], subject: string, kind: DocKind) => {
      const results: { name: string; ok: boolean; detail: string }[] = []
      const added: Doc[] = []
      for (const f of files) {
        try {
          const doc = newDoc(f.name, subject, kind, await parseFile(f))
          added.push(doc)
          results.push({ name: f.name, ok: true, detail: `${doc.pages.length} page${doc.pages.length === 1 ? '' : 's'}` })
        } catch (e) {
          results.push({ name: f.name, ok: false, detail: e instanceof Error ? e.message : String(e) })
        }
      }
      if (added.length) await save([...(docs ?? []), ...added])
      return results
    },
    [docs, save],
  )

  const remove = useCallback((id: string) => save((docs ?? []).filter((d) => d.id !== id)), [docs, save])

  const removeSubject = useCallback((subject: string) => save((docs ?? []).filter((d) => d.subject !== subject)), [docs, save])

  const loadSample = useCallback(async () => {
    const manifest: { file: string; subject: string; kind: DocKind }[] = await fetch('/sample/manifest.json').then((r) => r.json())
    const have = new Set((docs ?? []).map((d) => `${d.subject}/${d.name}`))
    const added: Doc[] = []
    for (const m of manifest) {
      if (have.has(`${m.subject}/${m.file}`)) continue
      const text = await fetch(`/sample/${m.file}`).then((r) => r.text())
      added.push(newDoc(m.file, m.subject, m.kind, splitText(text)))
    }
    await save([...(docs ?? []), ...added])
    return manifest[0]?.subject
  }, [docs, save])

  const subjects = useMemo(() => [...new Set((docs ?? []).map((d) => d.subject))].sort(), [docs])
  const index = useMemo(() => new SearchIndex(docs ?? []), [docs])

  return { docs, subjects, index, addFiles, remove, removeSubject, loadSample }
}

export type Library = ReturnType<typeof useLibrary>
