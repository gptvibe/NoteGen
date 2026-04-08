import type { VerifyPassOutput } from "@/lib/notegen/schemas";

export function renderVerifiedNotePackMarkdown(verify: VerifyPassOutput) {
  const lines: string[] = [`# ${verify.notePack.title}`, ""];

  for (const section of verify.notePack.sections) {
    lines.push(`## ${section.title}`, "");

    for (const item of section.items) {
      const citations = item.citations
        .map((citation) => `p.${citation.pageNumber}`)
        .join(", ");

      lines.push(`- **${item.title}:** ${item.claim} [${citations}]`);
      lines.push(`  Recall: ${item.recallPrompt}`);
    }

    lines.push("");
  }

  if (verify.notePack.warnings.warnings.length > 0) {
    lines.push("## Warnings", "");
    for (const warning of verify.notePack.warnings.warnings) {
      lines.push(`- ${warning.severity}: ${warning.message}`);
    }
    lines.push("");
  }

  return lines.join("\n").trim();
}
