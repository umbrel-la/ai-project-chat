import type { Project, Source } from "@/lib/data/projects";
import { normalizeText } from "@/lib/text-normalizer";
import { retrieveFromSources } from "@/lib/retrieval";

export type AnswerIntent = "deadlines" | "risk_actions" | "responsible" | "budget" | "status" | "general";
export type ConversationMessage = { role: "user" | "assistant"; content: string; projectId?: string; sourceIds?: string[] };

const riskActionPatterns = ["что сделать", "как убрать", "как их убрать", "снизить риск", "устранить риск", "убрать все риски", "что с этим делать"];

export function detectAnswerIntent(message: string): AnswerIntent {
  const text = normalizeText(message);
  if (riskActionPatterns.some((pattern) => text.includes(pattern))) return "risk_actions";
  if (["кто", "ответствен", "отвечает"].some((term) => text.includes(term))) return "responsible";
  if (["бюджет", "смет", "стоимост", "деньг", "перерасход", "отклонен"].some((term) => text.includes(term))) return "budget";
  if (["срок", "дата", "дедлайн", "когда", "чертеж", "готов"].some((term) => text.includes(term))) return "deadlines";
  if (["этап", "статус", "сейчас", "готовност"].some((term) => text.includes(term))) return "status";
  return "general";
}

function verifiedHistorySources(project: Project, history: ConversationMessage[]) {
  const ids = new Set(history.filter((message) => message.role === "assistant" && message.projectId === project.id).flatMap((message) => message.sourceIds ?? []));
  return project.sources.filter((source) => ids.has(source.id));
}

function referenceContext(history: ConversationMessage[], projectId: string) {
  return [...history].reverse().find((message) => message.role === "assistant" && message.projectId === projectId)?.content ?? "";
}

function isRelevantForIntent(source: Source, intent: AnswerIntent) {
  if (intent === "risk_actions") return source.type === "schedule" || source.type === "chat" || source.type === "brief";
  if (intent === "deadlines") return source.type === "schedule" || source.type === "chat" || source.type === "brief";
  if (intent === "budget") return source.type === "estimate" || source.type === "chat";
  if (intent === "responsible") return source.type === "chat" || source.type === "schedule" || source.type === "brief";
  return true;
}

function uniqueSources(sources: Source[], limit: number) {
  return [...new Map(sources.map((source) => [source.id, source])).values()].slice(0, limit);
}

export function retrieveWithConversation(project: Project, message: string, history: ConversationMessage[], limit = 3) {
  const intent = detectAnswerIntent(message);
  const previousSources = verifiedHistorySources(project, history);
  const reference = referenceContext(history, project.id);
  const contextualQuery = reference
    ? `${project.name}. Связанный контекст: ${reference}. Текущий вопрос: ${message}`
    : `${project.name}. Текущий вопрос: ${message}`;
  const projectSources = project.sources.filter((source) => isRelevantForIntent(source, intent));
  const currentRanked = retrieveFromSources(projectSources, contextualQuery, limit);
  const candidateRanked = retrieveFromSources(previousSources.filter((source) => isRelevantForIntent(source, intent)), contextualQuery, limit);
  const sources = uniqueSources([...currentRanked, ...candidateRanked], limit);
  return { sources, intent, contextualQuery, usedConversationReference: Boolean(reference) };
}
