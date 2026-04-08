import { NextResponse } from "next/server";

import { createBillingAdapter } from "@/lib/billing";
import { getServerEnv } from "@/lib/env";
import { getQueueHealth } from "@/lib/jobs/queue";
import { createNoteModelProvider } from "@/lib/providers";
import { isS3Configured } from "@/lib/storage/s3";

export function GET() {
  const env = getServerEnv();
  const provider = createNoteModelProvider();
  const billing = createBillingAdapter();

  return NextResponse.json({
    appUrl: env.APP_URL,
    provider: {
      id: provider.id,
      model: provider.model,
      capabilities: provider.capabilities,
    },
    billing: {
      adapter: billing.kind,
      enabled: billing.enabled,
    },
    storage: {
      configured: isS3Configured(),
    },
    queues: getQueueHealth(),
  });
}
