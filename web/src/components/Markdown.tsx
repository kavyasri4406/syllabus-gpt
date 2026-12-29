import ReactMarkdown from 'react-markdown'

/** Turn [1] or [1, 3] citations into links that point at source cards. */
function linkCitations(md: string): string {
  return md.replace(/\[(\d{1,2}(?:\s*,\s*\d{1,2})*)\](?!\()/g, (_, ids: string) =>
    ids
      .split(',')
      .map((id) => `[${id.trim()}](#src-${id.trim()})`)
      .join(''),
  )
}

export default function Markdown({ text, onCite }: { text: string; onCite?: (id: number) => void }) {
  return (
    <div className="markdown">
      <ReactMarkdown
        components={{
          a: ({ href, children }) => {
            const m = href?.match(/^#src-(\d+)$/)
            if (m && onCite) {
              return (
                <button className="cite" onClick={() => onCite(Number(m[1]))}>
                  {children}
                </button>
              )
            }
            return (
              <a href={href} target="_blank" rel="noreferrer">
                {children}
              </a>
            )
          },
        }}
      >
        {onCite ? linkCitations(text) : text}
      </ReactMarkdown>
    </div>
  )
}
