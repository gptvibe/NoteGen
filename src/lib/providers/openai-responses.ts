import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import type { z } from "zod";

import { getServerEnv } from "@/lib/env";
import type {
  NoteModelProvider,
  StructuredGenerationRequest,
} from "@/lib/providers/contracts";

export class OpenAIResponsesProvider implements NoteModelProvider {
  public readonly id = "openai-responses";

  public readonly capabilities = {
    supportsStructuredOutputs: true,
    supportsVision: true,
    supportsLongContext: true,
    supportsReasoningControls: true,
    supportsFileInputs: true,
  };

  public readonly model: string;

  private readonly client: OpenAI;

  public constructor() {
    const env = getServerEnv();

    if (!env.AI_API_KEY) {
      throw new Error("AI_API_KEY is required for the OpenAI Responses adapter.");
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
    const response = await this.client.responses.parse({
      model: this.model,
      instructions: request.instructions,
      input: JSON.stringify(request.input, null, 2),
      text: {
        format: zodTextFormat(request.schema, request.schemaName),
      },
    });

    return request.schema.parse(response.output_parsed);
  }
}
