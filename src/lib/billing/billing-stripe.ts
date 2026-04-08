import Stripe from "stripe";

import type {
  BillingAdapter,
  CheckoutSessionRequest,
  CheckoutSessionResult,
} from "@/lib/billing/adapter";
import { getServerEnv } from "@/lib/env";

export class BillingStripeAdapter implements BillingAdapter {
  public readonly kind = "billing-stripe" as const;

  public readonly enabled = true;

  private readonly stripe: Stripe;

  private readonly priceLookup: Record<CheckoutSessionRequest["planCode"], string>;

  public constructor() {
    const env = getServerEnv();

    if (!env.STRIPE_SECRET_KEY) {
      throw new Error(
        "STRIPE_SECRET_KEY is required when BILLING_ADAPTER=billing-stripe.",
      );
    }

    if (
      !env.STRIPE_PRICE_STUDENT ||
      !env.STRIPE_PRICE_STUDENT_PRO ||
      !env.STRIPE_PRICE_TEACHER
    ) {
      throw new Error(
        "Stripe price IDs must be provided through environment variables.",
      );
    }

    this.stripe = new Stripe(env.STRIPE_SECRET_KEY);
    this.priceLookup = {
      STUDENT: env.STRIPE_PRICE_STUDENT,
      STUDENT_PRO: env.STRIPE_PRICE_STUDENT_PRO,
      TEACHER: env.STRIPE_PRICE_TEACHER,
    };
  }

  async createCheckoutSession(
    input: CheckoutSessionRequest,
  ): Promise<CheckoutSessionResult> {
    const session = await this.stripe.checkout.sessions.create({
      mode: "subscription",
      customer_email: input.customerEmail,
      success_url: input.successUrl,
      cancel_url: input.cancelUrl,
      line_items: [
        {
          price: this.priceLookup[input.planCode],
          quantity: 1,
        },
      ],
      metadata: {
        planCode: input.planCode,
      },
    });

    return {
      enabled: true,
      url: session.url,
    };
  }

  async createCustomerPortalSession(
    customerId: string,
    returnUrl: string,
  ): Promise<string | null> {
    const session = await this.stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: returnUrl,
    });

    return session.url;
  }
}
