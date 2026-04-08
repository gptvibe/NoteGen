import { NextResponse } from "next/server";

import { runNoteGenerationPipeline } from "@/lib/notegen/pipeline";
import { noteJobRequestSchema } from "@/lib/notegen/schemas";

export async function POST(request: Request) {
  try {
    const payload = noteJobRequestSchema.parse(await request.json());
    const result = runNoteGenerationPipeline(payload);

    if (!result.usage.allowed) {
      return NextResponse.json(result, { status: 402 });
    }

    return NextResponse.json(result);
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Unable to run the note job.";

    return NextResponse.json(
      {
        error: message,
      },
      { status: 400 },
    );
  }
}
