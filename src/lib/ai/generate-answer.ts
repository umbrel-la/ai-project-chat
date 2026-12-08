import { generateText, Output } from "ai";
import { openai, type OpenAILanguageModelResponsesOptions } from "@ai-sdk/openai";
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
  const modelMessages = buildModelMessages(messages, sources, projectName, intent);
  const { output } = await generateText({
    model: openai.responses("gpt-4.1-mini"),
    system: systemPrompt,
    messages: modelMessages,
    output: Output.object({ schema: answerSchema }),
    providerOptions: { openai: { store: false } satisfies OpenAILanguageModelResponsesOptions },
    maxOutputTokens: 2000,
    temperature: 0.1,
    abortSignal: AbortSignal.timeout(25_000),
  });
  return output;
}
