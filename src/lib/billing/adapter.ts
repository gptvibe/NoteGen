import type { PlanCode } from "@/lib/billing/plans";

export type CheckoutSessionRequest = {
  planCode: Exclude<PlanCode, "FREE">;
  customerEmail: string;
  successUrl: string;
  cancelUrl: string;
};

export type CheckoutSessionResult = {
  url: string | null;
  enabled: boolean;
};

export interface BillingAdapter {
  kind: "billing-none" | "billing-stripe";
  enabled: boolean;
  createCheckoutSession(input: CheckoutSessionRequest): Promise<CheckoutSessionResult>;
  createCustomerPortalSession(customerId: string, returnUrl: string): Promise<string | null>;
}
