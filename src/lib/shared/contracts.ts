export const APP_DOCUMENT_FILE_TYPES = ["PDF", "DOCX"] as const;
export const APP_NOTE_MODES = ["CRAM", "STANDARD", "MASTERY"] as const;
export const APP_NOTE_PASS_NAMES = [
  "EXTRACT",
  "PRIORITIZE",
  "DRAFT",
  "VERIFY",
] as const;

export const DASHBOARD_NAV_ITEMS = [
  {
    href: "/dashboard",
    label: "Overview",
    description: "Monitor documents, jobs, and trust signals.",
  },
  {
    href: "/dashboard/documents",
    label: "Documents",
    description: "Manage uploads, parsing, OCR, and traceability.",
  },
  {
    href: "/dashboard/jobs",
    label: "Jobs",
    description: "Inspect parsing and 4-pass note-generation runs.",
  },
  {
    href: "/dashboard/settings",
    label: "Settings",
    description: "Adjust workspace, billing adapter, and model defaults.",
  },
] as const;

export const AUTH_SESSION_COOKIE_DEFAULT = "notegen_session";
