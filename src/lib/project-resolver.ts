import { getProject, projects, type Project } from "@/lib/data/projects";
import { normalizeText, significantWords } from "@/lib/text-normalizer";

export type Resolution =
  | { status: "resolved"; project: Project }
  | { status: "ambiguous"; candidates: Project[] }
  | { status: "not_found" };

function scoreProject(project: Project, message: string) {
  const text = normalizeText(message);
  const words = significantWords(text);
  const fields = [project.name, project.address, ...project.aliases].map(normalizeText);
  let score = 0;
  for (const field of fields) {
    if (text.includes(field)) score += 10;
    score += words.filter((word) => field.split(" ").some((fieldWord) => fieldWord === word || (word.length >= 6 && fieldWord.slice(0, 6) === word.slice(0, 6)))).length;
  }
  if (text.includes(project.type)) score += 7;
  if (text.includes(project.area.replace("²", ""))) score += 7;
  return score;
}

export function resolveProject(message: string, activeProjectId?: string): Resolution {
  const text = normalizeText(message);
  const flatTerms = ["квартира", "квартире", "квартиру", "квартиры", "петровский остров", "петровском острове"];
  const officeTerms = ["офис", "офисе", "офису", "невский проспект", "невском проспекте"];
  const namesFlat = flatTerms.some((term) => text.includes(term));
  const namesOffice = officeTerms.some((term) => text.includes(term));
  if (namesFlat && !namesOffice) return { status: "resolved", project: getProject("petrovskiy-flat")! };
  if (namesOffice && !namesFlat) return { status: "resolved", project: getProject("nevskiy-office")! };
  const scores = projects.map((project) => ({ project, score: scoreProject(project, message) })).filter(({ score }) => score > 0);
  if (!scores.length) return activeProjectId && getProject(activeProjectId) ? { status: "resolved", project: getProject(activeProjectId)! } : { status: "not_found" };
  scores.sort((a, b) => b.score - a.score);
  const [top, second] = scores;
  if (second && top.score - second.score < 4) return { status: "ambiguous", candidates: scores.filter(({ score }) => top.score - score < 4).map(({ project }) => project) };
  return { status: "resolved", project: top.project };
}
