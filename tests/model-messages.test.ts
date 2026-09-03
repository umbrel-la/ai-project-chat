import { describe, expect, it } from "vitest";
import { buildModelMessages } from "../src/lib/ai/generate-answer";
import { getProject } from "../src/lib/data/projects";

describe("model messages", () => {
  it("keeps budget and confirmed facts in the next assistant history message", () => {
    const history = [
      { role: "user" as const, content: "Что с бюджетом?" },
      { role: "assistant" as const, content: `[ASSISTANT_STRUCTURED_RESULT]\n${JSON.stringify({ budget: { approved: "8 500 000 ₽" }, confirmedFacts: [{ label: "Освещение", value: "Согласовано" }] })}\n[/ASSISTANT_STRUCTURED_RESULT]`, projectId: "petrovskiy-flat", sourceIds: ["flat-budget-v7"] },
      { role: "user" as const, content: "А какой риск?" },
    ];
    const messages = buildModelMessages(history, getProject("petrovskiy-flat")!.sources.slice(0, 1), "Квартира на Петровском острове", "budget");
    expect(messages[1].content).toContain("8 500 000 ₽");
    expect(messages[1].content).toContain("Согласовано");
    expect(messages[2].content).toContain("VERIFIED CONTEXT");
  });
});
