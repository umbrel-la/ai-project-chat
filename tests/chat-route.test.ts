import { APICallError } from "ai";
import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "../src/app/api/chat/route";
import * as generation from "../src/lib/ai/generate-answer";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("chat API configuration", () => {
  it("returns 503 when the AI Gateway key is missing", async () => {
    vi.stubEnv("AI_GATEWAY_API_KEY", undefined);
    vi.stubEnv("OPENROUTER_API_KEY", undefined);
    vi.stubEnv("AI_MODEL", "openai/gpt-5.4");
    const response = await POST(new Request("http://localhost/api/chat", { method: "POST", body: JSON.stringify({ messages: [{ role: "user", content: "сроки по квартире на Петровском" }] }) }));
    expect(response.status).toBe(503);
    expect((await response.json()).error).toContain("AI-модель не настроена");
  });

  it("rejects a revision without an employee comment before calling the model", async () => {
    const response = await POST(new Request("http://localhost/api/chat", {
      method: "POST",
      body: JSON.stringify({
        messages: [{ role: "user", content: "Сроки по квартире на Петровском" }],
        revision: {
          answerId: "8e8fd56c-ff8f-4534-b194-3e7c52f5603a",
          question: "Сроки по квартире на Петровском",
          structuredResult: {},
          comment: "   ",
          projectId: "petrovskiy-flat",
          sourceIds: [],
        },
      }),
    }));
    expect(response.status).toBe(400);
    expect((await response.json()).error).toContain("Опишите");
  });
});

describe("chat API recovery", () => {
  it("uses only the selected project's documents when the model returns 402", async () => {
    vi.spyOn(generation, "generateAnswer").mockRejectedValue(new APICallError({
      message: "Payment Required",
      url: "https://provider.test",
      requestBodyValues: {},
      statusCode: 402,
    }));
    const response = await POST(new Request("http://localhost/api/chat", {
      method: "POST",
      body: JSON.stringify({
        messages: [{ role: "user", content: "квартира офис" }],
        activeProjectId: "petrovskiy-flat",
        selectedProjectId: "nevskiy-office",
      }),
    }));
    expect(response.status).toBe(200);
    const result = await response.json();
    expect(result).toMatchObject({
      type: "answer",
      sourceOnly: true,
      project: { id: "nevskiy-office" },
    });
    expect(result.confirmedFacts.length).toBeGreaterThan(0);
    expect(result.confirmedFacts.flatMap((fact: { sourceIds: string[] }) => fact.sourceIds)).toEqual(result.sourceIds);
    expect(result.sources.every((source: { projectId: string }) => source.projectId === "nevskiy-office")).toBe(true);
  });

  it("returns 400 for malformed JSON", async () => {
    const response = await POST(new Request("http://localhost/api/chat", { method: "POST", body: "{" }));
    expect(response.status).toBe(400);
  });
});
