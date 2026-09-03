import { describe, expect, it } from "vitest";
import { validateCitations } from "../src/lib/citation-validator";
import { getProject } from "../src/lib/data/projects";
import type { AiAnswer } from "../src/lib/ai/schema";

const answer: AiAnswer = { summary: "ok", currentStage: { text: "Этап", sourceIds: ["flat-budget-v7", "invented", "nevskiy-office-budget"] }, deadlines: [], budget: null, confirmedFacts: [], actions: [], risks: [{ text: "R", sourceIds: ["invented"] }], missingInformation: [], sourceIds: ["invented"] };
describe("citation validator", () => {
  it("keeps only supplied project source ids and drops ungrounded facts", () => {
    const checked = validateCitations(answer, getProject("petrovskiy-flat")!.sources);
    expect(checked.currentStage?.sourceIds).toEqual(["flat-budget-v7"]);
    expect(checked.risks).toHaveLength(0);
    expect(checked.sources.map((source) => source.id)).toEqual(["flat-budget-v7"]);
  });
});
