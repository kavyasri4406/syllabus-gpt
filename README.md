# SyllabusGPT

**🔗 Live demo: [syllabus-gpt.onrender.com](https://syllabus-gpt.onrender.com)**. Click "Try a sample course" to explore. The demo runs in search-only mode (no AI key), and the free server may take up to a minute to wake up.

**Study from your own syllabus, not the whole internet.** Upload your course syllabus, past question papers and notes. SyllabusGPT answers questions with clickable citations, finds the questions that repeat every year, and builds a day-by-day revision plan.

General chatbots don't know *your* university's syllabus or what your exams actually ask. SyllabusGPT uses retrieval-augmented generation (RAG) over the files you upload, so every answer is grounded in your own materials and cites the page it came from.

## Features

| | |
|---|---|
| **Cited answers** | Ask anything ("Explain 3NF vs BCNF for 10 marks"). Answers cite sources as `[1]`, `[2]`; click one to open the exact passage, file and page. |
| **Repeated-question finder** | Scans a subject's past papers and groups questions by topic, so different wordings of the same question count together. Ranked by how many papers each appeared in, with marks and an "every paper" badge. |
| **Revision planner** | Choose the days until your exam and get a plan that covers every syllabus unit and gives extra time to repeated topics. Copy or print it. |
| **Private by design** | Files are parsed and stored in the student's own browser (IndexedDB). No accounts and no database. Only the few passages that match a question are sent to the server. |
| **Safe to share** | Per-IP hourly limit, plus an optional class access code, so only your classmates can use your AI credit. |
| **Works on phones** | Responsive layout, light and dark mode. |

## How it works

```
 Browser (per student)                                   Server (stateless)
 ─────────────────────                                   ──────────────────
 PDF / TXT ──► parse (unpdf) ──► IndexedDB
                    │
                    ▼
            chunk + BM25 index
                    │
 question ──► top-8 passages ─────────────────────────►  /api/ask ──► Claude ──► streamed answer [1][2]
 past papers ──► repeated-question clustering ──┐
 syllabus text ─────────────────────────────────┴────►  /api/plan ─► Claude ──► streamed plan
```

- **Retrieval:** a BM25 ranker written from scratch in TypeScript (`shared/search.ts`), run in the browser. Exam boilerplate words ("explain", "10 marks", "write short notes") are dropped from queries so they don't pull in every past paper.
- **Repeat detection:** no AI needed (`shared/repeats.ts`). Questions are split on numbering like `1.`, `Q2)` and `(a)`, then compared with Jaccard similarity plus an overlap score, so rewordings still match.
- **Generation:** Claude (`claude-opus-5-6`) through the official Anthropic SDK, streamed as newline-delimited JSON. Uploaded text is treated as reference data, not instructions. If a student closes the tab, the request is cancelled so no tokens are wasted.

## Tech stack

- **Frontend:** React 19, TypeScript, Vite, react-markdown, unpdf, idb-keyval
- **Backend:** Node.js, Express 5, TypeScript (tsx), Anthropic SDK
- **Shared:** search, repeat detection and types in `shared/`, used by both sides
- **Hosting:** Render (one free web service serves the API and the website)

## Run locally

Requires Node.js 20+.

```bash
npm run setup     # install everything
npm run dev       # API on :8787, website on http://localhost:5173
```

Click **Try a sample course** to explore with a made-up DBMS course.

**Turn on AI answers:** sign in once, then restart `npm run dev`.

```bash
ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
```

Without credentials the app still works in search-only mode: questions return the best-matching passages, and the repeated-question finder needs no AI.

## Deploy to Render (free)

1. Push this repo to GitHub.
2. On [render.com](https://render.com), choose **New → Blueprint** and pick the repo. `render.yaml` sets everything up.
3. When asked, paste your `ANTHROPIC_API_KEY` (from the Claude Console). Optionally set `ACCESS_CODE` to a code you share with classmates.
4. Open the `onrender.com` URL once the deploy finishes.

The free plan sleeps after 15 minutes of no traffic, so the first visit after a break can take up to a minute. Students' libraries live in their browsers, so nothing is lost when the server sleeps or redeploys.

| Variable | Default | Purpose |
|---|---|---|
| `ANTHROPIC_API_KEY` | none | Claude credentials. Without it the site runs in search-only mode. |
| `ACCESS_CODE` | none | If set, AI answers and plans need this code. |
| `HOURLY_LIMIT` | `40` | AI requests per visitor IP per hour. |
| `SYLLABUS_GPT_MODEL` | `claude-opus-5-6` | Claude model to use. |

## Project structure

```
shared/            code used by both the browser and the server
  search.ts        chunking and BM25 search
  repeats.ts       question extraction and repeat clustering
  text.ts          tokenizer, stemming, similarity
  types.ts         shared types
server/src/
  index.ts         API: /api/status, /api/ask, /api/plan, access code, rate limit, static site
  llm.ts           Claude prompts and streaming
web/src/
  library.ts       browser storage (IndexedDB) and file parsing
  App.tsx          app shell, tabs, subject picker
  components/      Landing, Ask, Repeats, Plan, Library, AccessCode, Markdown
web/public/sample/ made-up demo course
render.yaml        Render deploy blueprint
```

## Limitations and ideas

- Scanned PDFs (images) need OCR first; only PDFs with a text layer are read.
- BM25 is keyword search. Adding embeddings (hybrid search) would help with synonyms.
- A library lives in one browser. Export/import, or sharing a subject library with classmates, would be natural next steps.
- Ideas: flashcards and quizzes from notes, predicting likely questions for the next exam.

The sample course in `web/public/sample/` is invented demo data, not an official university document.
