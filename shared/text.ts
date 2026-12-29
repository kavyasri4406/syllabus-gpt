// Shared text utilities: tokenizing for search and similarity.

const STOPWORDS = new Set(
  `a an the and or but if then else of to in on at by for with from as is are was were be been being
  this that these those it its into about over under between than so such can could would should will
  shall may might must do does did done have has had having not no yes what which who whom whose when
  where why how all any each few more most other some own same very just also i you he she we they them
  their our your my me us his her there here up down out off again further once only both nor too`
    .split(/\s+/)
    .filter(Boolean),
);

// Words that appear in almost every exam question and carry no topic meaning.
const EXAM_WORDS = new Set(
  `explain describe discuss define write short note notes briefly brief detail detailed suitable example
  examples marks mark differentiate distinguish compare illustrate list give state justify answer question
  questions draw neat diagram help using elaborate outline what mention enumerate significance various
  following part unit difference differences advantage advantages disadvantage disadvantages important topic topics`
    .split(/\s+/)
    .filter(Boolean)
    .map(stem), // compared against stemmed tokens
);

function stem(word: string): string {
  if (word.length > 5 && word.endsWith("ing")) return word.slice(0, -3);
  if (word.length > 4 && word.endsWith("ies")) return word.slice(0, -3) + "y";
  if (word.length > 4 && word.endsWith("es")) return word.slice(0, -2);
  if (word.length > 4 && word.endsWith("ed")) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith("s") && !word.endsWith("ss")) return word.slice(0, -1);
  return word;
}

/** Tokens for BM25 search. Keeps numbers and short technical terms like "sql" or "2nf". */
export function tokenize(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9]+/g) ?? [])
    .filter((w) => !STOPWORDS.has(w) && (w.length > 1 || /\d/.test(w)))
    .map(stem);
}

/** Tokens for comparing exam questions: also drops exam boilerplate words. */
export function topicTokens(text: string): Set<string> {
  return new Set(tokenize(text).filter((w) => !EXAM_WORDS.has(w) && !/^\d+$/.test(w)));
}

export function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let inter = 0;
  for (const x of a) if (b.has(x)) inter++;
  return inter / (a.size + b.size - inter);
}
