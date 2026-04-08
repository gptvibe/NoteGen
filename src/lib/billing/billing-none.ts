import type {
  BillingAdapter,
  CheckoutSessionRequest,
  CheckoutSessionResult,
} from "@/lib/billing/adapter";

export class BillingNoneAdapter implements BillingAdapter {
  public readonly kind = "billing-none" as const;

  public readonly enabled = false;

  async createCheckoutSession(
    input: CheckoutSessionRequest,
  ): Promise<CheckoutSessionResult> {
    void input;
    return {
      enabled: false,
      url: null,
    };
  }

  async createCustomerPortalSession(
    customerId: string,
    returnUrl: string,
  ): Promise<string | null> {
    void customerId;
    void returnUrl;
    return null;
  }
}
