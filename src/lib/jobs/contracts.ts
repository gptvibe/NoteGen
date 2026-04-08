import { z } from "zod";

export const workerKindSchema = z.enum(["parsing", "note-generation"]);
export const parsingJobPayloadSchema = z.object({
  parsingJobId: z.string().min(1),
  documentId: z.string().min(1),
});
export const noteGenerationJobPayloadSchema = z.object({
  noteJobId: z.string().min(1),
});

export type WorkerKind = z.infer<typeof workerKindSchema>;
export type ParsingJobPayload = z.infer<typeof parsingJobPayloadSchema>;
export type NoteGenerationJobPayload = z.infer<
  typeof noteGenerationJobPayloadSchema
>;

export type WorkerHeartbeat = {
  worker: WorkerKind;
  queueName: string;
  concurrency: number;
};
