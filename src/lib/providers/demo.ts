import type { z } from "zod";

import type {
  NoteModelProvider,
  StructuredGenerationRequest,
} from "@/lib/providers/contracts";

export class DemoProvider implements NoteModelProvider {
  public readonly id = "demo";

  public readonly model = "demo-grounded-pipeline";

  public readonly capabilities = {
    supportsStructuredOutputs: true,
    supportsVision: false,
    supportsLongContext: false,
    supportsReasoningControls: false,
    supportsFileInputs: false,
  };

  async generateStructured<TSchema extends z.ZodType>(
    request: StructuredGenerationRequest<TSchema>,
  ): Promise<z.infer<TSchema>> {
    return request.schema.parse(request.input);
  }
}
