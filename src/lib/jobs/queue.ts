import { Queue } from "bullmq";
import IORedis from "ioredis";

import { getServerEnv } from "@/lib/env";
import {
  noteGenerationJobPayloadSchema,
  parsingJobPayloadSchema,
  type NoteGenerationJobPayload,
  type ParsingJobPayload,
} from "@/lib/jobs/contracts";

export const PARSING_QUEUE_NAME = "notegen-parsing";
export const NOTE_QUEUE_NAME = "notegen-note-generation";

let sharedConnection: IORedis | null = null;

export function getSharedRedisConnection() {
  if (sharedConnection) {
    return sharedConnection;
  }

  sharedConnection = new IORedis(getServerEnv().REDIS_URL, {
    maxRetriesPerRequest: null,
  });

  return sharedConnection;
}

export function createQueue(name: string) {
  return new Queue(name, {
    connection: getSharedRedisConnection(),
  });
}

export async function enqueueParsingJob(payload: ParsingJobPayload) {
  const queue = createQueue(PARSING_QUEUE_NAME);
  const parsed = parsingJobPayloadSchema.parse(payload);

  return queue.add(`parse:${parsed.documentId}`, parsed, {
    jobId: `parsing-${parsed.parsingJobId}`,
    removeOnComplete: 20,
    removeOnFail: 50,
  });
}

export async function enqueueNoteGenerationJob(
  payload: NoteGenerationJobPayload,
) {
  const queue = createQueue(NOTE_QUEUE_NAME);
  const parsed = noteGenerationJobPayloadSchema.parse(payload);

  return queue.add(`note:${parsed.noteJobId}`, parsed, {
    jobId: `note-${parsed.noteJobId}`,
    removeOnComplete: 20,
    removeOnFail: 50,
  });
}

export function getQueueHealth() {
  return {
    queueNames: [PARSING_QUEUE_NAME, NOTE_QUEUE_NAME],
    redisUrl: getServerEnv().REDIS_URL,
  };
}
