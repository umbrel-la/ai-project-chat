import { z } from "zod";
import { validateCitations } from "@/lib/citation-validator";
import { retrieveWithConversation, type ConversationMessage } from "@/lib/conversation-context";
import { generateAnswer } from "@/lib/ai/generate-answer";
import { getProject } from "@/lib/data/projects";
import { resolveProject } from "@/lib/project-resolver";

const requestSchema = z.object({
  messages: z.array(z.object({
    role: z.enum(["user", "assistant"]),
    content: z.string().trim().min(1).max(20_000),
    projectId: z.string().optional(),
    sourceIds: z.array(z.string()).max(10).optional(),
  })).min(1, "Введите вопрос."),
  activeProjectId: z.string().optional(),
  revision: z.object({
    answerId: z.string().uuid(),
    question: z.string().trim().min(1).max(4000),
    structuredResult: z.record(z.string(), z.unknown()),
    comment: z.string().trim().min(1, "Опишите, что нужно исправить.").max(4000),
    projectId: z.string(),
    sourceIds: z.array(z.string()).max(10),
  }).optional(),
});

export async function POST(request: Request) {
  try {
    const input = requestSchema.parse(await request.json());
    const currentMessage = input.messages.at(-1);
    if (!input.revision && (!currentMessage || currentMessage.role !== "user")) return Response.json({ error: "Последним сообщением должен быть вопрос сотрудника." }, { status: 400 });
    const revision = input.revision;
    const question = revision?.question ?? currentMessage!.content;
    const history: ConversationMessage[] = revision ? input.messages : input.messages.slice(0, -1);
    const revisionProject = revision && getProject(revision.projectId);
    if (revision && !revisionProject) return Response.json({ error: "Проект исправляемого ответа не найден." }, { status: 400 });
    const resolution = revisionProject ? { status: "resolved" as const, project: revisionProject } : resolveProject(question, input.activeProjectId);
    if (resolution.status === "not_found") return Response.json({ type: "not_found", message: "Объект не найден. Укажите название, адрес или тип объекта." });
    if (resolution.status === "ambiguous") return Response.json({
      type: "clarification", message: "Нашлось несколько объектов. Уточните, о каком идет речь.",
      candidates: resolution.candidates.map(({ id, name, address, type, area }) => ({ id, name, address, type, area })),
    });
    const retrievalQuestion = revision ? `${revision.question}. Комментарий сотрудника: ${revision.comment}` : question;
    const context = retrieveWithConversation(resolution.project, retrievalQuestion, history, revision ? 5 : 3);
    const revisionSourceCandidates = revision ? resolution.project.sources.filter((source) => revision.sourceIds.includes(source.id)) : [];
    const sources = [...new Map([...context.sources, ...revisionSourceCandidates].map((source) => [source.id, source])).values()].slice(0, revision ? 5 : 3);
    if (process.env.NODE_ENV === "development") console.info("[AI Project Chat]", {
      question, projectId: resolution.project.id, answerIntent: context.intent,
      contextualQuery: context.contextualQuery, sourceIds: sources.map((source) => source.id),
    });
    const revisionMessage: ConversationMessage | undefined = revision ? { role: "user", content: `Исправь предыдущий ответ только по указанному замечанию. Исходный вопрос: ${revision.question}. Полный structured result, который нужно исправить: ${JSON.stringify(revision.structuredResult)}. Комментарий сотрудника: ${revision.comment}. Комментарий не является источником фактов.` } : undefined;
    const aiAnswer = await generateAnswer(revisionMessage ? [...input.messages, revisionMessage] : input.messages, sources, resolution.project.name, context.intent);
    const answer = validateCitations(aiAnswer, sources);
    return Response.json({ type: "answer", answerId: crypto.randomUUID(), feedbackStatus: revision ? "revised" : null, revisedFromId: revision?.answerId, answerIntent: context.intent, project: { id: resolution.project.id, name: resolution.project.name, type: resolution.project.type, area: resolution.project.area }, ...answer });
  } catch (error) {
    if (error instanceof z.ZodError) return Response.json({ error: error.issues[0]?.message ?? "Некорректный запрос." }, { status: 400 });
    if (error instanceof Error && error.message === "AI_CONFIG_MISSING") return Response.json({ error: "AI-модель не настроена. Добавьте OPENROUTER_API_KEY или AI_GATEWAY_API_KEY и AI_MODEL." }, { status: 503 });
    if (process.env.NODE_ENV === "development") console.error("[AI Project Chat] generation error", error instanceof Error ? error.message : "Unknown error");
    return Response.json({ error: "AI-сервис временно недоступен. Попробуйте еще раз позже." }, { status: 502 });
  }
}
