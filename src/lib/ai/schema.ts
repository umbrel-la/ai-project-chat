import { z } from "zod";

export const answerSchema = z.object({
  summary: z.string().describe("Краткий внутренний ответ только из контекста."),
  currentStage: z.object({ text: z.string(), sourceIds: z.array(z.string()) }).nullable(),
  deadlines: z.array(z.object({ title: z.string(), date: z.string(), status: z.enum(["по плану", "есть риск", "просрочено"]), sourceIds: z.array(z.string()) })).max(5),
  budget: z.object({ approved: z.string().nullable(), forecast: z.string().nullable(), deviation: z.string().nullable(), comment: z.string(), sourceIds: z.array(z.string()) }).nullable(),
  confirmedFacts: z.array(z.object({ label: z.string(), value: z.string(), sourceIds: z.array(z.string()) })).max(8),
  actions: z.array(z.object({ text: z.string(), sourceIds: z.array(z.string()) })).max(4),
  risks: z.array(z.object({ text: z.string(), sourceIds: z.array(z.string()) })).max(5),
  missingInformation: z.array(z.string()).max(5),
  sourceIds: z.array(z.string()).max(10),
});

export type AiAnswer = z.infer<typeof answerSchema>;
