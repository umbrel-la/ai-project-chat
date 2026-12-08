import { generateText, Output } from "ai";
import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import type { Source } from "@/lib/data/projects";
import type { ModelMessage } from "ai";
import type { AnswerIntent, ConversationMessage } from "@/lib/conversation-context";
import { answerSchema, type AiAnswer } from "@/lib/ai/schema";
import { systemPrompt, verifiedContextBlock } from "@/lib/ai/prompt";

export function buildModelMessages(messages: ConversationMessage[], sources: Source[], projectName: string, intent: AnswerIntent): ModelMessage[] {
  return messages.map((message, index) => {
    const isLatestUserMessage = message.role === "user" && index === messages.length - 1;
    return { role: message.role, content: isLatestUserMessage ? `${message.content}\n\n${verifiedContextBlock(projectName, sources, intent)}` : message.content };
  });
}

export async function generateAnswer(messages: ConversationMessage[], sources: Source[], projectName: string, intent: AnswerIntent): Promise<AiAnswer> {
  const model = process.env.AI_MODEL;
  const openRouterKey = process.env.OPENROUTER_API_KEY;
  const gatewayKey = process.env.AI_GATEWAY_API_KEY;
  if (!model || (!openRouterKey && !gatewayKey)) throw new Error("AI_CONFIG_MISSING");
  const selectedModel = openRouterKey ? createOpenRouter({ apiKey: openRouterKey }).chat(model) : model;
  const modelMessages = buildModelMessages(messages, sources, projectName, intent);
  const { output } = await generateText({
    model: selectedModel,
    system: systemPrompt,
    messages: modelMessages,
    output: Output.object({ schema: answerSchema }),
    providerOptions: openRouterKey ? { openrouter: { reasoning: { effort: "low", exclude: true } } } : undefined,
    maxOutputTokens: 2000,
    temperature: 0.1,
    abortSignal: AbortSignal.timeout(25_000),
  });
  return output;
}
