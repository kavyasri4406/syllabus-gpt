// Find questions that repeat across past papers, without any LLM call.
import type { Doc, PaperQuestion, RepeatCluster } from "./types.js";
import { jaccard, topicTokens } from "./text.js";

const MARKS_RE = /[([]\s*(\d{1,2})\s*(?:marks?|m)?\s*[)\]]/i;
// Split before "1. ", "Q2) ", "12. ", "(a) ", "b) " when followed by text.
const SPLIT_RE = /(?=(?:^|\s)(?:Q\.?\s*)?\d{1,2}\s*[.)]\s+\S)|(?=(?:^|\s)\(?[a-h]\)\s+\S)/gim;
const MARKER_RE = /^\s*(?:Q\.?\s*)?(?:\d{1,2}\s*[.)]|\(?[a-h]\))\s*/i;
// Paper headers and section titles that are not questions.
const HEADER_RE = /question paper|max(?:imum)?\.? marks|time\s*:\s*\d|end semester|register number/i;
const SECTION_RE = /\s*PART\s+[A-Z]\b.*$/;

/** Jaccard, or overlap when one question's topic words are all inside the other's (rewordings). */
function similarity(a: Set<string>, b: Set<string>): number {
  const j = jaccard(a, b);
  if (Math.min(a.size, b.size) < 3) return j;
  let inter = 0;
  for (const x of a) if (b.has(x)) inter++;
  return Math.max(j, 0.8 * (inter / Math.min(a.size, b.size)));
}

export function extractQuestions(doc: Doc): PaperQuestion[] {
  const out: PaperQuestion[] = [];
  doc.pages.forEach((page, i) => {
    for (const raw of page.split(SPLIT_RE)) {
      const marksMatch = raw.match(MARKS_RE);
      if (HEADER_RE.test(raw)) continue;
      const text = raw.replace(SECTION_RE, "").replace(MARKER_RE, "").replace(MARKS_RE, "").replace(/\s+/g, " ").trim();
      if (text.length < 15 || text.length > 400) continue;
      if (topicTokens(text).size < 2) continue;
      out.push({ text, docId: doc.id, docName: doc.name, page: i + 1, marks: marksMatch ? Number(marksMatch[1]) : undefined });
    }
  });
  return out;
}

export function findRepeats(papers: Doc[], threshold = 0.45): RepeatCluster[] {
  const questions = papers.flatMap(extractQuestions);
  const clusters: { members: PaperQuestion[]; tokens: Set<string>[] }[] = [];

  for (const q of questions) {
    const t = topicTokens(q.text);
    let best: (typeof clusters)[number] | undefined;
    let bestScore = threshold;
    for (const c of clusters) {
      const score = Math.max(...c.tokens.map((ct) => similarity(t, ct)));
      if (score >= bestScore) {
        best = c;
        bestScore = score;
      }
    }
    if (best) {
      best.members.push(q);
      best.tokens.push(t);
    } else {
      clusters.push({ members: [q], tokens: [t] });
    }
  }

  return clusters
    .map(({ members }) => {
      const marksCount = new Map<number, number>();
      for (const m of members) if (m.marks) marksCount.set(m.marks, (marksCount.get(m.marks) ?? 0) + 1);
      const marks = [...marksCount.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
      const question = [...members].sort((a, b) => a.text.length - b.text.length)[0].text;
      return { question, papers: new Set(members.map((m) => m.docId)).size, occurrences: members, marks };
    })
    .filter((c) => c.papers >= 2)
    .sort((a, b) => b.papers - a.papers || b.occurrences.length - a.occurrences.length || (b.marks ?? 0) - (a.marks ?? 0));
}
