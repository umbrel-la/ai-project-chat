import { afterEach, describe, expect, it } from "vitest";
import { POST } from "../src/app/api/chat/route";

const originalKey = process.env.AI_GATEWAY_API_KEY;
const originalOpenRouterKey = process.env.OPENROUTER_API_KEY;
const originalModel = process.env.AI_MODEL;
afterEach(() => {
  process.env.AI_GATEWAY_API_KEY = originalKey;
  process.env.OPENROUTER_API_KEY = originalOpenRouterKey;
  process.env.AI_MODEL = originalModel;
});

describe("chat API configuration", () => {
  it("returns 503 when the AI Gateway key is missing", async () => {
    delete process.env.AI_GATEWAY_API_KEY;
    delete process.env.OPENROUTER_API_KEY;
    process.env.AI_MODEL = "openai/gpt-5.4";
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
