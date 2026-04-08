import type { BillingAdapter } from "@/lib/billing/adapter";
import { BillingNoneAdapter } from "@/lib/billing/billing-none";
import { BillingStripeAdapter } from "@/lib/billing/billing-stripe";
import { getServerEnv } from "@/lib/env";

export function createBillingAdapter(): BillingAdapter {
  const env = getServerEnv();

  if (env.BILLING_ADAPTER === "billing-stripe") {
    return new BillingStripeAdapter();
  }

  return new BillingNoneAdapter();
}
