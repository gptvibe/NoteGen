import { describe, expect, it } from "vitest";

import {
  PLAN_DEFINITIONS,
  creditsForPages,
  evaluatePlanAllowance,
} from "@/lib/billing/plans";

describe("billing plan logic", () => {
  it("uses the launch pricing table", () => {
    expect(
      PLAN_DEFINITIONS.map((plan) => [plan.code, plan.monthlyPriceCents]),
    ).toEqual([
      ["FREE", 0],
      ["STUDENT", 900],
      ["STUDENT_PRO", 2500],
      ["TEACHER", 5900],
    ]);
  });

  it("applies the documented page-band credit schedule", () => {
    expect(creditsForPages(25)).toBe(1);
    expect(creditsForPages(75)).toBe(2);
    expect(creditsForPages(200)).toBe(3);
  });

  it("blocks jobs that exceed a plan's per-job page limit", () => {
    const allowance = evaluatePlanAllowance({
      planCode: "FREE",
      pageCount: 26,
      jobsUsedThisMonth: 0,
    });

    expect(allowance.allowed).toBe(false);
    expect(allowance.reason).toContain("25 pages per job");
  });

  it("blocks jobs when the monthly job cap has already been reached", () => {
    const allowance = evaluatePlanAllowance({
      planCode: "STUDENT",
      pageCount: 40,
      jobsUsedThisMonth: 30,
    });

    expect(allowance.allowed).toBe(false);
    expect(allowance.reason).toContain("30 jobs per month");
  });

  it("blocks jobs when there are not enough credits available", () => {
    const allowance = evaluatePlanAllowance({
      planCode: "TEACHER",
      pageCount: 151,
      jobsUsedThisMonth: 0,
      creditsAvailable: 2,
    });

    expect(allowance.allowed).toBe(false);
    expect(allowance.reason).toContain("remaining credits");
  });
});
