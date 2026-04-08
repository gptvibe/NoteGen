import type { z } from "zod";

export type ProviderCapabilities = {
  supportsStructuredOutputs: boolean;
  supportsVision: boolean;
  supportsLongContext: boolean;
  supportsReasoningControls: boolean;
  supportsFileInputs: boolean;
};

export type StructuredGenerationRequest<TSchema extends z.ZodType> = {
  schemaName: string;
  instructions: string;
  input: unknown;
  schema: TSchema;
};

export interface NoteModelProvider {
  id: string;
  model: string;
  capabilities: ProviderCapabilities;
  generateStructured<TSchema extends z.ZodType>(
    request: StructuredGenerationRequest<TSchema>,
  ): Promise<z.infer<TSchema>>;
}
