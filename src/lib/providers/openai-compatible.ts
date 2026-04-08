import OpenAI from "openai";
import type { z } from "zod";

import { getServerEnv } from "@/lib/env";
import type {
  NoteModelProvider,
  StructuredGenerationRequest,
} from "@/lib/providers/contracts";

export class OpenAICompatibleProvider implements NoteModelProvider {
  public readonly id = "openai-compatible";

  public readonly capabilities = {
    supportsStructuredOutputs: true,
    supportsVision: false,
    supportsLongContext: true,
    supportsReasoningControls: false,
    supportsFileInputs: false,
  };

  public readonly model: string;

  private readonly client: OpenAI;

  public constructor() {
    const env = getServerEnv();

    if (!env.AI_API_KEY || !env.AI_BASE_URL) {
      throw new Error(
        "AI_API_KEY and AI_BASE_URL are required for the OpenAI-compatible adapter.",
      );
    }

    this.model = env.AI_MODEL;
    this.client = new OpenAI({
      apiKey: env.AI_API_KEY,
      baseURL: env.AI_BASE_URL,
    });
  }

  async generateStructured<TSchema extends z.ZodType>(
    request: StructuredGenerationRequest<TSchema>,
  ): Promise<z.infer<TSchema>> {
    const completion = await this.client.chat.completions.create({
      model: this.model,
      response_format: {
        type: "json_object",
      },
      messages: [
        {
          role: "system",
          content: `${request.instructions}\nReturn JSON only.`,
        },
        {
          role: "user",
          content: JSON.stringify(request.input, null, 2),
        },
      ],
    });

    const rawContent = completion.choices[0]?.message?.content;

    if (!rawContent) {
      throw new Error("The OpenAI-compatible provider returned no content.");
    }

    return request.schema.parse(JSON.parse(rawContent));
  }
}
