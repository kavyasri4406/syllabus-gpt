// SyllabusGPT API. Stateless: students' files and search index live in their browser,
// which sends only the top passages for each question.
import fs from "node:fs";
import path from "node:path";
import express, { type Request, type Response } from "express";
import Anthropic from "@anthropic-ai/sdk";
import type { DocKind, Source, StreamEvent } from "../../shared/types.js";
import { llmConfigured, streamAnswer, streamPlan } from "./llm.js";

const PORT = Number(process.env.PORT ?? 8787);
// Optional shared code so only your classmates can use your Claude credit.
const ACCESS_CODE = process.env.ACCESS_CODE ?? "";
// Requests per student IP per hour (questions and plans count together).
const HOURLY_LIMIT = Number(process.env.HOURLY_LIMIT ?? 40);

const KINDS: DocKind[] = ["syllabus", "paper", "notes"];
const MAX_SOURCES = 10;
const MAX_SOURCE_CHARS = 4000;
const MAX_QUESTION_CHARS = 2000;
const MAX_SYLLABUS_CHARS = 60000;

const app = express();
app.set("trust proxy", 1); // Render and most hosts sit behind one proxy
app.use(express.json({ limit: "1mb" }));

// ---- guards ----
const usage = new Map<string, { count: number; resetAt: number }>();

function checkAccess(req: Request): string | null {
  if (ACCESS_CODE && req.get("x-access-code") !== ACCESS_CODE) return "access";
  const ip = req.ip ?? "unknown";
  const now = Date.now();
  const entry = usage.get(ip);
  if (!entry || entry.resetAt < now) {
    usage.set(ip, { count: 1, resetAt: now + 3600_000 });
    return null;
  }
  if (entry.count >= HOURLY_LIMIT) {
    const mins = Math.ceil((entry.resetAt - now) / 60000);
    return `You've reached ${HOURLY_LIMIT} requests this hour. Try again in ${mins} minute${mins === 1 ? "" : "s"}.`;
  }
  entry.count++;
  return null;
}

function cleanSources(raw: unknown): Source[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, MAX_SOURCES).map((s, i) => ({
    id: i + 1,
    docId: String(s?.docId ?? ""),
    file: String(s?.file ?? "file").slice(0, 200),
    kind: KINDS.includes(s?.kind) ? s.kind : "notes",
    subject: String(s?.subject ?? "").slice(0, 100),
    page: Number(s?.page) || 1,
    text: String(s?.text ?? "").slice(0, MAX_SOURCE_CHARS),
    score: 0,
  }));
}

// ---- streaming helpers: newline-delimited JSON events ----
function startStream(res: Response) {
  res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("X-Accel-Buffering", "no");
  const controller = new AbortController();
  res.on("close", () => controller.abort()); // stop paying for tokens if the student leaves
  const send = (e: StreamEvent) => {
    if (!res.writableEnded) res.write(JSON.stringify(e) + "\n");
  };
  return { send, signal: controller.signal };
}

function describeError(err: unknown): string {
  if (err instanceof Anthropic.AuthenticationError) return "The server's Claude credentials were rejected. The site owner needs to update ANTHROPIC_API_KEY.";
  if (err instanceof Anthropic.RateLimitError) return "Claude is busy right now. Wait a moment and try again.";
  if (err instanceof Anthropic.APIError) return `Claude API error ${err.status ?? ""}: ${err.message}`;
  return err instanceof Error ? err.message : String(err);
}

// ---- routes ----
app.get("/api/status", (_req, res) => {
  res.json({ llm: llmConfigured(), accessCode: Boolean(ACCESS_CODE), hourlyLimit: HOURLY_LIMIT });
});

app.post("/api/check-code", (req, res) => {
  res.json({ ok: !ACCESS_CODE || req.body?.code === ACCESS_CODE });
});

app.post("/api/ask", async (req, res) => {
  const { send, signal } = startStream(res);
  try {
    const question = String(req.body.question ?? "").trim().slice(0, MAX_QUESTION_CHARS);
    const sources = cleanSources(req.body.sources);
    if (!question) throw new Error("Ask a question first");
    if (sources.length === 0) throw new Error("No matching passages were sent with the question");
    if (!llmConfigured()) throw new Error("Claude isn't configured on this server yet.");
    const denied = checkAccess(req);
    if (denied) throw new Error(denied === "access" ? "Enter the access code to get written answers." : denied);
    const { stopReason } = await streamAnswer(question, sources, (text) => send({ type: "text", text }), signal);
    if (stopReason === "refusal") send({ type: "notice", message: "Claude declined to answer this question." });
    if (stopReason === "max_tokens") send({ type: "notice", message: "The answer was cut off because it hit the length limit." });
  } catch (err) {
    if (!signal.aborted) send({ type: "error", message: describeError(err) });
  }
  send({ type: "done" });
  res.end();
});

app.post("/api/plan", async (req, res) => {
  const { send, signal } = startStream(res);
  try {
    const subject = String(req.body.subject ?? "").slice(0, 100);
    const days = Math.min(30, Math.max(1, Number(req.body.days) || 5));
    const syllabus = String(req.body.syllabus ?? "").slice(0, MAX_SYLLABUS_CHARS);
    const rawRepeats: unknown[] = Array.isArray(req.body.repeats) ? req.body.repeats : [];
    const repeats = rawRepeats.slice(0, 25).map((r) => {
      const o = (r ?? {}) as Record<string, unknown>;
      return { question: String(o.question ?? "").slice(0, 400), papers: Number(o.papers) || 1, marks: Number(o.marks) || undefined };
    });
    if (!syllabus && repeats.length === 0) throw new Error("Upload a syllabus or past papers for this subject first");
    if (!llmConfigured()) throw new Error("Claude isn't configured on this server yet.");
    const denied = checkAccess(req);
    if (denied) throw new Error(denied === "access" ? "Enter the access code to make a plan." : denied);
    const { stopReason } = await streamPlan(subject, days, syllabus, repeats, (text) => send({ type: "text", text }), signal);
    if (stopReason === "refusal") send({ type: "notice", message: "Claude declined to make this plan." });
  } catch (err) {
    if (!signal.aborted) send({ type: "error", message: describeError(err) });
  }
  send({ type: "done" });
  res.end();
});

// In production, serve the built web app from the same port.
const WEB_DIST = path.resolve(import.meta.dirname, "..", "..", "web", "dist");
if (fs.existsSync(WEB_DIST)) {
  app.use(express.static(WEB_DIST));
  app.get(/^\/(?!api\/).*/, (_req, res) => res.sendFile("index.html", { root: WEB_DIST }));
}

app.listen(PORT, () => {
  console.log(
    `SyllabusGPT API on http://localhost:${PORT} (Claude ${llmConfigured() ? "configured" : "not configured"}, access code ${ACCESS_CODE ? "on" : "off"}, ${HOURLY_LIMIT}/hour limit)`,
  );
});
