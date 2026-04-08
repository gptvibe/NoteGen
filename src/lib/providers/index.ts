import { getServerEnv } from "@/lib/env";
import { DemoProvider } from "@/lib/providers/demo";
import type { NoteModelProvider } from "@/lib/providers/contracts";
import { OpenAICompatibleProvider } from "@/lib/providers/openai-compatible";
import { OpenAIResponsesProvider } from "@/lib/providers/openai-responses";

export function createNoteModelProvider(): NoteModelProvider {
  const env = getServerEnv();

  if (env.AI_PROVIDER_KIND === "openai-responses" && env.AI_API_KEY) {
    return new OpenAIResponsesProvider();
  }

  if (
    env.AI_PROVIDER_KIND === "openai-compatible" &&
    env.AI_API_KEY &&
    env.AI_BASE_URL
  ) {
    return new OpenAICompatibleProvider();
  }

  return new DemoProvider();
}
