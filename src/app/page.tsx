"use client";
import { useMemo, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, ChevronDown, Clipboard, FileText, LoaderCircle, PencilLine, Send, Sparkles, TriangleAlert } from "lucide-react";

type Source = { id: string; projectId: string; title: string; type: string; date: string; version?: string; excerpt: string };
type FeedbackStatus = null | "correct" | "needs_revision" | "revised";
type Answer = { type: "answer"; sourceOnly?: boolean; answerId: string; feedbackStatus: FeedbackStatus; answerIntent: "deadlines" | "risk_actions" | "responsible" | "budget" | "status" | "general"; project: { id: string; name: string; type: string; area: string }; summary: string; currentStage: { text: string } | null; deadlines: { title: string; date: string; status: string }[]; budget: { approved: string | null; forecast: string | null; deviation: string | null; comment: string } | null; confirmedFacts: { label: string; value: string }[]; actions: { text: string }[]; risks: { text: string }[]; missingInformation: string[]; sourceIds: string[]; sources: Source[] };
type Result = Answer | { type: "clarification"; message: string; candidates: { id: string; name: string; address: string; type: string; area: string }[] } | { type: "not_found"; message: string };
type Entry = { question: string; result: Result; superseded?: boolean; revised?: boolean };
const examples = ["Сроки по квартире на Петровском", "Какие ближайшие сроки по офису на Невском?", "Что с бюджетом квартиры на Петровском?", "Какой сейчас бюджет офиса на Невском?", "Кто отвечает за офис на Невском и есть ли задержки?", "Что уже согласовано по офису на Невском?"];
const feedbackStorageKey = "ai-project-chat-feedback";

function saveFeedback(record: Record<string, unknown>) {
  try {
    const existing = JSON.parse(localStorage.getItem(feedbackStorageKey) ?? "[]");
    localStorage.setItem(feedbackStorageKey, JSON.stringify([...(Array.isArray(existing) ? existing : []), record]));
  } catch {
    localStorage.setItem(feedbackStorageKey, JSON.stringify([record]));
  }
}

export default function Home() {
  const [entries, setEntries] = useState<Entry[]>([]); const [input, setInput] = useState(""); const [active, setActive] = useState<string>(); const [loading, setLoading] = useState(false); const [error, setError] = useState(""); const [feedback, setFeedback] = useState<"good" | "fix" | undefined>(); const [revisionComment, setRevisionComment] = useState(""); const [revisionOpen, setRevisionOpen] = useState(false); const [revising, setRevising] = useState(false); const scrollRef = useRef<HTMLDivElement>(null);
  const latest = useMemo(() => [...entries].reverse().find((x): x is Entry & { result: Answer } => !x.superseded && x.result.type === "answer")?.result, [entries]);
  async function ask(question = input, chosen?: string, replaceIndex?: number) {
    if (!question.trim() || loading) return;
    setLoading(true); setError(""); if (replaceIndex === undefined) setInput("");
    try {
      const previousEntries = replaceIndex === undefined ? entries : entries.slice(0, replaceIndex);
      const messages = [...entriesToMessages(previousEntries), { role: "user" as const, content: question }];
      const response = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages, activeProjectId: active, selectedProjectId: chosen }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      if (data.type === "answer") setActive(data.project.id);
      setEntries((old) => replaceIndex === undefined ? [...old, { question, result: data }] : old.map((entry, index) => index === replaceIndex ? { ...entry, result: data } : entry));
      requestAnimationFrame(() => scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" }));
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Сетевая ошибка. Попробуйте ещё раз."); }
    finally { setLoading(false); }
  }
  const reset = () => { setEntries([]); setActive(undefined); setError(""); setFeedback(undefined); setInput(""); setRevisionComment(""); setRevisionOpen(false); };
  const confirmAnswer = () => {
    if (!latest || latest.feedbackStatus === "correct") return;
    const question = entries.find((entry) => entry.result.type === "answer" && entry.result.answerId === latest.answerId)?.question ?? "";
    const record = { answerId: latest.answerId, projectId: latest.project.id, question, sourceIds: latest.sourceIds, status: "correct", timestamp: new Date().toISOString() };
    saveFeedback(record);
    setEntries((items) => items.map((entry) => entry.result.type === "answer" && entry.result.answerId === latest.answerId ? { ...entry, result: { ...entry.result, feedbackStatus: "correct" } } : entry));
    setFeedback("good");
  };
  const rebuildAnswer = async () => {
    if (!latest || !revisionComment.trim() || revising) return;
    const target = entries.find((entry) => entry.result.type === "answer" && entry.result.answerId === latest.answerId);
    if (!target || target.result.type !== "answer") return;
    setRevising(true); setError("");
    try {
      const response = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: entriesToMessages(entries), activeProjectId: active, revision: { answerId: latest.answerId, question: target.question, structuredResult: structuredForHistory(latest), comment: revisionComment.trim(), projectId: latest.project.id, sourceIds: latest.sourceIds } }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error);
      const revisedResult = data as Answer;
      saveFeedback({ answerId: latest.answerId, projectId: latest.project.id, question: target.question, sourceIds: latest.sourceIds, status: "needs_revision", comment: revisionComment.trim(), timestamp: new Date().toISOString() });
      setEntries((items) => [...items.map((entry) => entry.result.type === "answer" && entry.result.answerId === latest.answerId ? { ...entry, superseded: true, result: { ...entry.result, feedbackStatus: "needs_revision" as const } } : entry), { question: target.question, result: revisedResult, revised: true }]);
      setRevisionComment(""); setRevisionOpen(false); setFeedback(undefined);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Не удалось пересобрать ответ."); }
    finally { setRevising(false); }
  };
  return <main className="omnistack min-h-screen"><div className="relative z-10 mx-auto max-w-6xl px-4 py-8 sm:px-8">
    <div className="app-shell overflow-hidden rounded-[15px]">
      <header className="app-header flex items-center justify-between gap-4 px-5 py-4"><div className="flex items-center gap-3"><span className="logo-mark">K</span><div><p className="eyebrow text-blue-900">PROJECT CHAT</p><h1 className="text-base font-bold text-blue-950">AI Project Chat</h1></div></div><div className="flex items-center gap-3"><span className="hidden text-xs text-blue-950/70 sm:block">● 2 объекта в базе</span><button onClick={reset} className="new-dialog">Новый диалог</button></div></header>
      <div className="grid min-h-[720px] lg:grid-cols-[65%_35%]">
        <section className="chat-pane flex min-h-0 flex-col p-6">
          {!entries.length && <div className="intro animate-in"><p className="eyebrow text-blue-700">AI PROJECT INTELLIGENCE</p><h2 className="mt-3 text-3xl font-bold tracking-tight text-blue-950">Единый чат по проектам</h2><p className="mt-2 max-w-xl text-sm leading-6 text-blue-950/70">Напишите вопрос как человеку. Ассистент сам найдет объект или попросит уточнить.</p><div className="mt-5 flex flex-wrap gap-2">{examples.map((item) => <button className="example-chip" key={item} onClick={() => ask(item)}>{item}</button>)}</div></div>}
          <div ref={scrollRef} className="chat-history mt-6 flex flex-1 flex-col gap-4 overflow-y-auto pr-1">
            {entries.map((entry, index) => !entry.superseded && <div key={`${entry.question}-${index}`}>{!entry.revised && <div className="user-bubble ml-auto max-w-md">{entry.question}</div>}<ChatResult result={entry.result} revised={entry.revised} choose={(projectId) => ask(entry.question, projectId, index)} /></div>)}
            {loading && <div className="loading-line"><LoaderCircle className="h-4 w-4 animate-spin" /> Ищу в документах проекта и формирую ответ…</div>}
          </div>
          {error && <div className="error-line"><TriangleAlert className="h-4 w-4" />{error}</div>}
          <form onSubmit={(event) => { event.preventDefault(); ask(); }} className="composer mt-4 flex gap-2"><textarea value={input} onChange={(event) => setInput(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); ask(); } }} maxLength={4000} placeholder="Задайте вопрос по проекту…" /><button aria-label="Спросить" disabled={loading || !input.trim()} className="ask-button"><Send className="h-4 w-4" /><span>Спросить</span></button></form>
        </section>
        <aside className="control-pane p-6">
          <section><p className="side-title"><Sparkles className="h-4 w-4" />Контроль ответа</p><p className="mt-2 text-sm leading-5 text-white/65">Ассистент отвечает только по источникам проекта и показывает пробелы в данных.</p></section>
          <section className="side-section"><p className="side-title"><FileText className="h-4 w-4" />Источники</p>{latest ? <div className="mt-3 space-y-3">{latest.sources.map((source) => <details key={source.id} className="source-row"><summary><span><b>{source.title}</b><small>{source.type} · {source.date}</small></span><ChevronDown className="chevron h-4 w-4" /></summary><p>{source.excerpt}</p><code>{source.id}</code></details>)}</div> : <p className="empty-side">После ответа здесь появятся использованные документы.</p>}</section>
          <section className="side-section"><p className="side-title">Проверка</p><div className="mt-3 grid gap-2">{latest && <button onClick={() => navigator.clipboard.writeText(latest.sourceOnly ? [latest.summary, ...latest.confirmedFacts.map((fact) => `${fact.label}: ${fact.value}`)].join("\n\n") : latest.summary)} className="copy-button"><Clipboard className="h-4 w-4" />Скопировать ответ</button>}<button onClick={confirmAnswer} disabled={!latest || latest.feedbackStatus === "correct"} className={`feedback ${feedback === "good" || latest?.feedbackStatus === "correct" ? "active correct" : ""}`}><CheckCircle2 className="h-4 w-4" />{latest?.feedbackStatus === "correct" ? "Ответ подтверждён" : "Ответ верный"}</button><button onClick={() => { setRevisionOpen(true); setFeedback("fix"); }} disabled={!latest || latest.feedbackStatus === "correct"} className={`feedback ${feedback === "fix" ? "active" : ""}`}><PencilLine className="h-4 w-4" />Нужно исправить</button></div>{revisionOpen && latest && <div className="revision-form"><label htmlFor="revision-comment">Что неверно или чего не хватает?</label><textarea id="revision-comment" value={revisionComment} onChange={(event) => setRevisionComment(event.target.value)} placeholder="Например: уточните ответственного за согласование." /><div><button onClick={() => { setRevisionOpen(false); setRevisionComment(""); }}>Отмена</button><button onClick={rebuildAnswer} disabled={!revisionComment.trim() || revising}>{revising ? "Пересборка…" : "Пересобрать ответ"}</button></div></div>}</section>
        </aside>
      </div>
    </div>
  </div></main>;
}

function structuredForHistory(result: Answer) {
  return {
    type: result.type, project: result.project, answerIntent: result.answerIntent, summary: result.summary,
    nearestDate: result.deadlines[0] ?? null, mainRisk: result.risks[0] ?? null, currentStage: result.currentStage,
    deadlines: result.deadlines, budget: result.budget, confirmedFacts: result.confirmedFacts, actions: result.actions,
    risks: result.risks, missingInformation: result.missingInformation, sourceIds: result.sourceIds,
  };
}
function structuredHistoryContent(result: Result) {
  if (result.type === "answer") {
    return `[ASSISTANT_STRUCTURED_RESULT]\n${JSON.stringify(structuredForHistory(result))}\n[/ASSISTANT_STRUCTURED_RESULT]`;
  }
  return result.message;
}
export function entriesToMessages(entries: Entry[]) {
  return entries.filter((entry) => !entry.superseded).flatMap((entry) => [
    { role: "user" as const, content: entry.question },
    { role: "assistant" as const, content: structuredHistoryContent(entry.result), ...(entry.result.type === "answer" ? { projectId: entry.result.project.id, sourceIds: entry.result.sourceIds } : {}) },
  ]);
}

function ChatResult({ result, revised, choose }: { result: Result; revised?: boolean; choose: (id: string) => void }) {
  if (result.type === "not_found") return <div className="notice-card"><TriangleAlert className="h-4 w-4" />{result.message}</div>;
  if (result.type === "clarification") return <div className="notice-card"><p>{result.message}</p><div className="mt-3 grid gap-2">{result.candidates.map((candidate) => <button key={candidate.id} onClick={() => choose(candidate.id)} className="candidate-card"><b>{candidate.name}</b><span>{candidate.address} · {candidate.type} · {candidate.area}</span></button>)}</div></div>;
  const nearestDeadline = result.deadlines[0];
  const mainRisk = result.risks[0];
  const isRiskActions = result.answerIntent === "risk_actions";
  const isResponsible = result.answerIntent === "responsible";
  const isBudget = result.answerIntent === "budget";
  const isDeadlines = result.answerIntent === "deadlines";
  return <><div className="project-status"><CheckCircle2 className="h-4 w-4" />Найден объект: <b>{result.project.name}</b><span>· {result.project.type}, {result.project.area}</span></div><article className="answer-card"><div className="flex items-center justify-between gap-2"><p className="eyebrow">{result.sourceOnly ? (revised ? "Источники по замечанию" : "Ответ по документам") : (revised ? "Исправленная версия" : "Внутренняя справка")}</p><span className="source-count">{sourceLabel(result.sources.length)}</span></div><div className="answer-priority"><p className="summary">{result.summary}</p>{isDeadlines && nearestDeadline && <div className="key-fact"><span>Ближайшая дата</span><strong>{nearestDeadline.date}</strong><em>{nearestDeadline.title}</em></div>}</div>{!isRiskActions && !isResponsible && mainRisk && <div className="risk-banner"><AlertTriangle className="h-4 w-4" /><div><b>Главный риск</b><p>{mainRisk.text}</p></div></div>}<div className="answer-details">{result.sourceOnly ? <Info title="Фрагменты документов" values={result.confirmedFacts.map((fact) => `${fact.label}: ${fact.value}`)} /> : isRiskActions ? <><Info title="Действия" values={result.actions.map((action) => action.text)} /><Info title="Требуется уточнение" values={result.missingInformation} /></> : isResponsible ? <><Info title="Подтвержденные сведения" values={result.confirmedFacts.map((fact) => `${fact.label}: ${fact.value}`)} /><Info title="Не хватает данных" values={result.missingInformation} /></> : isBudget ? <><Budget budget={result.budget} /><Info title="Связанный риск" values={result.risks.map((risk) => risk.text)} warning /><Info title="Не хватает данных" values={result.missingInformation} /></> : <><Info title="Текущий этап" values={result.currentStage ? [result.currentStage.text] : []} /><Timeline deadlines={result.deadlines} /><Budget budget={result.budget} /><Info title="Подтвержденные факты" values={result.confirmedFacts.map((fact) => `${fact.label}: ${fact.value}`)} /><Info title="Риски" values={result.risks.slice(1).map((risk) => risk.text)} warning /><Info title="Не хватает данных" values={result.missingInformation} /></>}</div></article></>;
}
function Timeline({ deadlines }: { deadlines: Answer["deadlines"] }) { return deadlines.length ? <section className="info-block"><h3>Сроки</h3><div className="timeline">{deadlines.map((deadline) => <div className="timeline-row" key={`${deadline.date}-${deadline.title}`}><strong>{deadline.date}</strong><span>{deadline.title}</span><Status status={deadline.status} /></div>)}</div></section> : null; }
function Budget({ budget }: { budget: Answer["budget"] }) { return budget ? <section className="info-block"><h3>Бюджет</h3><div className="budget-grid"><span>Утверждено <strong>{budget.approved ?? "нет данных"}</strong></span><span>Прогноз <strong>{budget.forecast ?? "нет данных"}</strong></span><span className={budget.deviation?.startsWith("+") ? "negative" : ""}>Отклонение <strong>{budget.deviation ?? "нет данных"}</strong></span></div><p className="budget-note">{budget.comment}</p></section> : null; }
function Status({ status }: { status: string }) { const tone = status === "по плану" ? "ok" : status === "есть риск" ? "risk" : status === "просрочено" ? "late" : "empty"; return <span className={`status-badge ${tone}`}>{status}</span>; }
function Info({ title, values, warning }: { title: string; values: string[]; warning?: boolean }) { return values.length ? <section className={warning ? "info-block warning" : "info-block"}><h3>{title}</h3><ul>{values.map((value) => <li key={value}>{value}</li>)}</ul></section> : null; }
function sourceLabel(count: number) { const mod100 = count % 100; const mod10 = count % 10; const word = mod100 >= 11 && mod100 <= 14 ? "источников" : mod10 === 1 ? "источник" : mod10 >= 2 && mod10 <= 4 ? "источника" : "источников"; return `${count} ${word}`; }
