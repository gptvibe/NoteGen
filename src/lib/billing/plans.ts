export type PlanCode = "FREE" | "STUDENT" | "STUDENT_PRO" | "TEACHER";

export type PlanDefinition = {
  code: PlanCode;
  name: string;
  monthlyPriceCents: number;
  jobsPerMonth: number;
  maxPagesPerJob: number;
  includedCredits: number;
  batchUpload: boolean;
  publishing: boolean;
};

export const PLAN_DEFINITIONS: PlanDefinition[] = [
  {
    code: "FREE",
    name: "Free",
    monthlyPriceCents: 0,
    jobsPerMonth: 3,
    maxPagesPerJob: 25,
    includedCredits: 3,
    batchUpload: false,
    publishing: false,
  },
  {
    code: "STUDENT",
    name: "Student",
    monthlyPriceCents: 900,
    jobsPerMonth: 30,
    maxPagesPerJob: 75,
    includedCredits: 30,
    batchUpload: false,
    publishing: false,
  },
  {
    code: "STUDENT_PRO",
    name: "Student Pro",
    monthlyPriceCents: 2500,
    jobsPerMonth: 100,
    maxPagesPerJob: 200,
    includedCredits: 100,
    batchUpload: false,
    publishing: false,
  },
  {
    code: "TEACHER",
    name: "Teacher",
    monthlyPriceCents: 5900,
    jobsPerMonth: 300,
    maxPagesPerJob: 300,
    includedCredits: 300,
    batchUpload: true,
    publishing: true,
  },
];

export const EXTRA_CREDITS_ADD_ON = {
  credits: 25,
  priceCents: 1200,
};

export function getPlanDefinition(planCode: PlanCode) {
  const plan = PLAN_DEFINITIONS.find((candidate) => candidate.code === planCode);

  if (!plan) {
    throw new Error(`Unknown plan code: ${planCode}`);
  }

  return plan;
}

export function creditsForPages(pageCount: number) {
  if (!Number.isInteger(pageCount) || pageCount <= 0) {
    throw new Error("Page count must be a positive integer.");
  }

  if (pageCount <= 50) {
    return 1;
  }

  if (pageCount <= 150) {
    return 2;
  }

  if (pageCount <= 300) {
    return 3;
  }

  throw new Error("Jobs above 300 pages are outside the supported credit bands.");
}

export function evaluatePlanAllowance(input: {
  planCode: PlanCode;
  pageCount: number;
  jobsUsedThisMonth: number;
  creditsAvailable?: number;
}) {
  const plan = getPlanDefinition(input.planCode);
  const credits = creditsForPages(input.pageCount);

  if (input.pageCount > plan.maxPagesPerJob) {
    return {
      allowed: false,
      credits,
      reason: `${plan.name} allows up to ${plan.maxPagesPerJob} pages per job.`,
    };
  }

  if (input.jobsUsedThisMonth >= plan.jobsPerMonth) {
    return {
      allowed: false,
      credits,
      reason: `${plan.name} allows ${plan.jobsPerMonth} jobs per month.`,
    };
  }

  if (
    typeof input.creditsAvailable === "number" &&
    input.creditsAvailable < credits
  ) {
    return {
      allowed: false,
      credits,
      reason: `${plan.name} does not have enough remaining credits for a ${input.pageCount}-page job.`,
    };
  }

  return {
    allowed: true,
    credits,
    reason: null,
  };
}
