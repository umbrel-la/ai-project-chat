import type { Project, Source } from "@/lib/data/projects";
import { normalizeText, significantWords } from "@/lib/text-normalizer";

const synonymGroups = [
  ["срок", "дата", "дедлайн", "когда", "готово", "задержка", "чертеж"],
  ["бюджет", "деньги", "стоимость", "смета", "сумма", "перерасход"],
  ["этап", "статус", "сейчас", "готовность"],
  ["диван", "кресло", "стол", "комплектация", "обивка", "мебель"],
  ["свет", "освещение", "светильник"],
  ["согласовано", "утверждено", "выбрано", "решение", "согласование"],
  ["риск", "риски", "рисков", "убрать риск", "снизить риск", "устранить риск", "задержка", "сдвиг", "зависимость", "несогласовано"],
];

function expand(words: string[]) {
  const all = new Set(words);
  for (const group of synonymGroups) if (group.some((term) => words.some((word) => word.startsWith(term) || term.startsWith(word)))) group.forEach((term) => all.add(term));
  return [...all];
}

export function retrieveFromSources(sources: Source[], question: string, limit = 5): Source[] {
  const terms = expand(significantWords(question));
  return sources
    .map((source) => {
      const body = normalizeText(source.content);
      const title = normalizeText(`${source.title} ${source.tags.join(" ")}`);
      const score = terms.reduce((total, term) => total + (body.includes(term) ? 1 : 0) + (title.includes(term) ? 3 : 0), 0);
      return { source, score };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ source }) => source);
}

export function retrieve(project: Project, question: string, limit = 5): Source[] {
  return retrieveFromSources(project.sources, question, limit);
}
