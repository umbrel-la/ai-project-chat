import { describe, expect, it } from "vitest";
import { detectAnswerIntent, retrieveWithConversation, type ConversationMessage } from "../src/lib/conversation-context";
import { getProject } from "../src/lib/data/projects";

const flat = getProject("petrovskiy-flat")!;
const office = getProject("nevskiy-office")!;
const flatHistory: ConversationMessage[] = [
  { role: "user", content: "Сроки по квартире на Петровском" },
  { role: "assistant", content: "Есть риск из-за светильников.", projectId: flat.id, sourceIds: ["flat-passport", "flat-schedule-v7", "flat-chat"] },
  { role: "user", content: "Что сделать, чтобы риски убрать?" },
  { role: "assistant", content: "Нужно согласовать расположение светильников.", projectId: flat.id, sourceIds: ["flat-schedule-v7", "flat-chat"] },
];

describe("conversation context", () => {
  it("uses all prior matching-project turns and verified source ids", () => {
    const result = retrieveWithConversation(flat, "кто за это отвечает?", flatHistory);
    expect(result.intent).toBe("responsible");
    expect(result.contextualQuery).toContain("Нужно согласовать расположение светильников");
    expect(result.sources.map((source) => source.id)).toEqual(expect.arrayContaining(["flat-schedule-v7", "flat-chat"]));
  });
  it("rejects source ids from another project", () => {
    const result = retrieveWithConversation(flat, "как их убрать?", [{ role: "assistant", content: "Чужой ответ", projectId: flat.id, sourceIds: ["nevskiy-office-budget"] }]);
    expect(result.sources).not.toContainEqual(expect.objectContaining({ id: "nevskiy-office-budget" }));
  });
  it("does not apply flat context to an explicitly named office", () => {
    const result = retrieveWithConversation(office, "какие сроки у офиса на Невском", flatHistory);
    expect(result.intent).toBe("deadlines");
    expect(result.sources.every((source) => source.projectId === office.id)).toBe(true);
  });
  it.each([["как их убрать?", "risk_actions"], ["а сроки?", "deadlines"], ["кто отвечает?", "responsible"], ["бюджет", "budget"]])("detects intent: %s", (message, intent) => {
    expect(detectAnswerIntent(message)).toBe(intent);
  });
  it("excludes budget and approval sources for risk actions", () => {
    const result = retrieveWithConversation(flat, "что сделать конкретно чтобы убрать все риски?", flatHistory);
    expect(result.intent).toBe("risk_actions");
    expect(result.sources.every((source) => source.type !== "estimate" && source.type !== "approval")).toBe(true);
  });
});
