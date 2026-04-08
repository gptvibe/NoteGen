import { PLAN_DEFINITIONS } from "../src/lib/billing/plans";
import { createPrismaClient } from "../src/lib/db";

const prisma = createPrismaClient();

async function main() {
  for (const plan of PLAN_DEFINITIONS) {
    await prisma.plan.upsert({
      where: { code: plan.code },
      update: {
        name: plan.name,
        monthlyPriceCents: plan.monthlyPriceCents,
        jobsPerMonth: plan.jobsPerMonth,
        maxPagesPerJob: plan.maxPagesPerJob,
        includedCredits: plan.includedCredits,
        batchUpload: plan.batchUpload,
        publishing: plan.publishing,
        addOnCredits: 25,
        addOnPriceCents: 1200,
      },
      create: {
        code: plan.code,
        name: plan.name,
        monthlyPriceCents: plan.monthlyPriceCents,
        jobsPerMonth: plan.jobsPerMonth,
        maxPagesPerJob: plan.maxPagesPerJob,
        includedCredits: plan.includedCredits,
        batchUpload: plan.batchUpload,
        publishing: plan.publishing,
        addOnCredits: 25,
        addOnPriceCents: 1200,
      },
    });
  }
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
