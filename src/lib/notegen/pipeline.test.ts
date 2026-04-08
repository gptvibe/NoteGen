import { describe, expect, it } from "vitest";

import { demoNoteJobRequest } from "@/lib/notegen/demo-data";
import { runNoteGenerationPipeline } from "@/lib/notegen/pipeline";

describe("runNoteGenerationPipeline", () => {
  it("returns only verified notes with citations", () => {
    const result = runNoteGenerationPipeline(demoNoteJobRequest);

    expect(result.verify.notePack.sections.length).toBeGreaterThan(0);

    for (const section of result.verify.notePack.sections) {
      for (const item of section.items) {
        expect(item.citations.length).toBeGreaterThan(0);
      }
    }
  });

  it("weakens low-confidence OCR-derived claims instead of asserting them strongly", () => {
    const result = runNoteGenerationPipeline(demoNoteJobRequest);
    const claims = result.verify.notePack.sections.flatMap((section) =>
      section.items.map((item) => item.claim),
    );

    expect(claims.some((claim) => claim.startsWith("Source may indicate:"))).toBe(
      true,
    );
  });

  it("surfaces exam profile weakness when exam-specific behavior is suppressed", () => {
    const result = runNoteGenerationPipeline(demoNoteJobRequest);

    expect(
      result.verify.notePack.warnings.warnings.some(
        (warning) => warning.code === "EXAM_PROFILE_WEAK",
      ),
    ).toBe(true);
  });
});
