import { noteJobRequestSchema } from "@/lib/notegen/schemas";

export const demoNoteJobRequest = noteJobRequestSchema.parse({
  mode: "STANDARD",
  planCode: "FREE",
  jobsUsedThisMonth: 1,
  examProfile: {
    name: "Generic Course",
    groundedByEvidence: false,
    commandWords: [],
    questionPatterns: [],
  },
  documents: [
    {
      id: "doc_acids_bases",
      title: "Acids and Bases Revision Pack",
      filename: "acids-bases.pdf",
      fileType: "PDF",
      mimeType: "application/pdf",
      parseHints: {
        pdfHasTextLayer: true,
        visuallyDependentPages: [],
        formulaHeavyPages: [2],
        tableLossRiskPages: [3],
        incompletePages: [],
      },
      pages: [
        {
          pageNumber: 1,
          text: "Acids donate protons, while bases accept protons. Strong acids dissociate almost completely in water. Neutralisation forms a salt and water.",
          confidence: 0.98,
          visuallyDependent: false,
          formulaHeavy: false,
          tableLossRisk: false,
          incomplete: false,
        },
        {
          pageNumber: 2,
          text: "pH = -log10[H+]. Students often confuse strong acids with concentrated acids. Strength depends on ionisation, not concentration alone.",
          confidence: 0.96,
          visuallyDependent: false,
          formulaHeavy: true,
          tableLossRisk: false,
          incomplete: false,
        },
        {
          pageNumber: 3,
          text: "A titration curve shows a sharp pH change near the equivalence point. Exam questions often ask why the indicator changes colour close to the endpoint.",
          confidence: 0.93,
          visuallyDependent: false,
          formulaHeavy: false,
          tableLossRisk: true,
          incomplete: false,
        },
      ],
    },
    {
      id: "doc_scanned_notes",
      title: "Teacher Margin Notes",
      filename: "teacher-notes.pdf",
      fileType: "PDF",
      mimeType: "application/pdf",
      parseHints: {
        pdfHasTextLayer: false,
        visuallyDependentPages: [1],
        formulaHeavyPages: [],
        tableLossRiskPages: [],
        incompletePages: [1],
      },
      pages: [
        {
          pageNumber: 1,
          text: "",
          ocrText:
            "Endpoint is where the indicator changes colour. Source partly unclear near graph labels.",
          confidence: 0.64,
          visuallyDependent: true,
          formulaHeavy: false,
          tableLossRisk: false,
          incomplete: true,
        },
      ],
    },
  ],
});
