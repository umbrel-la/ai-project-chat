import type { Source } from "@/lib/data/projects";
import type { AiAnswer } from "@/lib/ai/schema";

const validIds = (ids: string[], sources: Source[]) => ids.filter((id) => sources.some((source) => source.id === id));

export function validateCitations(answer: AiAnswer, sources: Source[]) {
  const currentStage = answer.currentStage && { ...answer.currentStage, sourceIds: validIds(answer.currentStage.sourceIds, sources) };
  const deadlines = (answer.deadlines ?? []).map((deadline) => ({ ...deadline, sourceIds: validIds(deadline.sourceIds, sources) })).filter((deadline) => deadline.sourceIds.length);
  const budget = answer.budget && { ...answer.budget, sourceIds: validIds(answer.budget.sourceIds, sources) };
  const confirmedFacts = (answer.confirmedFacts ?? []).map((fact) => ({ ...fact, sourceIds: validIds(fact.sourceIds, sources) })).filter((fact) => fact.sourceIds.length);
  const actions = (answer.actions ?? []).map((action) => ({ ...action, sourceIds: validIds(action.sourceIds, sources) })).filter((action) => action.sourceIds.length);
  const risks = (answer.risks ?? []).map((risk) => ({ ...risk, sourceIds: validIds(risk.sourceIds, sources) })).filter((risk) => risk.sourceIds.length);
  const sourceIds = validIds(answer.sourceIds, sources);
  const usedIds = new Set([...sourceIds, ...(currentStage?.sourceIds ?? []), ...deadlines.flatMap((item) => item.sourceIds), ...(budget?.sourceIds ?? []), ...confirmedFacts.flatMap((item) => item.sourceIds), ...actions.flatMap((item) => item.sourceIds), ...risks.flatMap((item) => item.sourceIds)]);
  const references = sources.filter((source) => usedIds.has(source.id)).map((source) => ({
    id: source.id, projectId: source.projectId, title: source.title, type: source.type, date: source.date, version: source.version, excerpt: source.content.slice(0, 260),
  }));
  return { ...answer, currentStage: currentStage?.sourceIds.length ? currentStage : null, deadlines, budget: budget?.sourceIds.length ? budget : null, confirmedFacts, actions, risks, missingInformation: answer.missingInformation ?? [], sourceIds, sources: references };
}
