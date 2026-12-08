import { APICallError } from "ai";
import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "../src/app/api/chat/route";
import * as generation from "../src/lib/ai/generate-answer";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("chat API configuration", () => {
  it("returns document excerpts without contacting the provider when the OpenAI key is missing", async () => {
    vi.stubEnv("OPENAI_API_KEY", undefined);
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const response = await POST(new Request("http://localhost/api/chat", { method: "POST", body: JSON.stringify({ messages: [{ role: "user", content: "сроки по квартире на Петровском" }] }) }));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ type: "answer", sourceOnly: true, sourceIds: expect.arrayContaining(["flat-schedule-v7"]) });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("generates a structured answer through OpenAI Responses using only OPENAI_API_KEY", async () => {
    vi.stubEnv("OPENAI_API_KEY", "test-openai-key");
    const sourceIds = ["flat-schedule-v7"];
    const output = {
      summary: "Рабочий комплект запланирован на 12.09.2026.",
      currentStage: null,
      deadlines: [{ title: "Выпуск рабочего комплекта", date: "12.09.2026", status: "по плану", sourceIds }],
      budget: null,
      confirmedFacts: [],
      actions: [],
      risks: [],
      missingInformation: [],
      sourceIds,
    };
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(Response.json({
      id: "resp_test",
      model: "gpt-4.1-mini",
      output: [{
        type: "message",
        role: "assistant",
        id: "msg_test",
        content: [{ type: "output_text", text: JSON.stringify(output), annotations: [] }],
      }],
    }));
    vi.stubGlobal("fetch", fetchMock);

    const response = await POST(new Request("http://localhost/api/chat", {
      method: "POST",
      body: JSON.stringify({ messages: [{ role: "user", content: "сроки по квартире на Петровском" }] }),
    }));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      type: "answer",
      sourceOnly: false,
      summary: output.summary,
      deadlines: output.deadlines,
      sources: [{ id: "flat-schedule-v7", projectId: "petrovskiy-flat" }],
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [[url, request = {}]] = fetchMock.mock.calls;
    expect(url).toBe("https://api.openai.com/v1/responses");
    expect(new Headers(request.headers).get("authorization")).toBe("Bearer test-openai-key");
    expect(JSON.parse(String(request.body))).toMatchObject({
      model: "gpt-4.1-mini",
      store: false,
      text: { format: { type: "json_schema", strict: true } },
    });
    expect(request.body).toContain("flat-schedule-v7");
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
  it("uses only the selected project's documents when the model returns a quota error", async () => {
    vi.spyOn(generation, "generateAnswer").mockRejectedValue(new APICallError({
      message: "Insufficient quota",
      url: "https://provider.test",
      requestBodyValues: {},
      statusCode: 429,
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
