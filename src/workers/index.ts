import { createNoteGenerationWorker } from "@/workers/note-generation-worker";
import { createParsingWorker } from "@/workers/parsing-worker";

createParsingWorker();
createNoteGenerationWorker();

console.log("[workers] Parsing and note-generation workers started.");
