import { Worker } from "bullmq";

import { processParsingJob } from "@/lib/documents/service";
import { getServerEnv } from "@/lib/env";
import { parsingJobPayloadSchema } from "@/lib/jobs/contracts";
import { getSharedRedisConnection, PARSING_QUEUE_NAME } from "@/lib/jobs/queue";

export function createParsingWorker() {
  return new Worker(
    PARSING_QUEUE_NAME,
    async (job) => {
      const payload = parsingJobPayloadSchema.parse(job.data);
      console.log(`[parsing-worker] Processing parsing job ${payload.parsingJobId}.`);
      const result = await processParsingJob(payload.parsingJobId);

      return {
        parseMode: result.parseMode,
        pageCount: result.pageCount,
        sourceSpans: result.sourceSpans.length,
        chunks: result.chunks.length,
        warnings: result.warnings.length,
      };
    },
    {
      connection: getSharedRedisConnection(),
      concurrency: getServerEnv().WORKER_CONCURRENCY,
    },
  );
}

if (require.main === module) {
  createParsingWorker();
  console.log(`[parsing-worker] Listening on ${PARSING_QUEUE_NAME}.`);
}
