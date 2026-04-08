import { Worker } from "bullmq";

import { getServerEnv } from "@/lib/env";
import { getSharedRedisConnection, NOTE_QUEUE_NAME } from "@/lib/jobs/queue";

export function createNoteGenerationWorker() {
  return new Worker(
    NOTE_QUEUE_NAME,
    async (job) => {
      console.log(`[note-worker] Received job ${job.id}.`);
      console.log(
        "[note-worker] Scaffold only: persisted pass execution will be connected next.",
      );

      return {
        accepted: true,
        scaffold: true,
      };
    },
    {
      connection: getSharedRedisConnection(),
      concurrency: getServerEnv().WORKER_CONCURRENCY,
    },
  );
}

if (require.main === module) {
  createNoteGenerationWorker();
  console.log(`[note-worker] Listening on ${NOTE_QUEUE_NAME}.`);
}
