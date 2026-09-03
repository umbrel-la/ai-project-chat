import { describe, expect, it } from "vitest";
import { entriesToMessages } from "../src/app/page";

const answer = (answerId: string, summary: string) => ({
  type: "answer" as const,
  answerId,
  feedbackStatus: null,
  answerIntent: "general" as const,
  project: { id: "petrovskiy-flat", name: "Квартира на Петровском острове", type: "квартира", area: "86 м²" },
  summary,
  currentStage: null,
  deadlines: [],
  budget: null,
  confirmedFacts: [],
  actions: [],
  risks: [],
  missingInformation: [],
  sourceIds: ["flat-passport"],
  sources: [],
});

describe("feedback conversation history", () => {
  it("uses the revised answer, not its superseded version, in subsequent requests", () => {
    const messages = entriesToMessages([
      { question: "Какой этап?", result: answer("8e8fd56c-ff8f-4534-b194-3e7c52f5603a", "Старый ответ"), superseded: true },
      { question: "Какой этап?", result: { ...answer("8c219247-3b19-48cb-afc6-2a2812dfa3fc", "Исправленный ответ"), feedbackStatus: "revised" }, revised: true },
    ]);
    expect(messages).toHaveLength(2);
    expect(messages[1].content).toContain("Исправленный ответ");
    expect(messages[1].content).not.toContain("Старый ответ");
  });
});
