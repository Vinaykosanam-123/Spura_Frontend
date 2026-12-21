// Official Razorpay Checkout Web SDK loader & strictly locked ₹2,399 / ₹750 option helpers.

import type { CheckoutSession, PricingPlan } from './types';

export const RAZORPAY_GATEWAY_LINK = 'https://razorpay.me/@kosanamvinay';
export const RAZORPAY_MERCHANT_DISPLAY = 'SPURA · KOSANAM VINAY';
export const ALLOWED_PLAN_AMOUNTS_MINOR = [239900, 75000] as const;

export function isAllowedPlanAmountMinor(amountMinor: number): boolean {
  return amountMinor === 239900 || amountMinor === 75000;
}

/**
 * Filters pricing plans so strictly ONLY the 2 allowed options are presented:
 * 1) ₹2,399 (239900 paise · 12 months Full Cohort)
 * 2) ₹750 (75000 paise · 1 month Monthly Plan)
 */
export function filterAllowedPricingPlans(plans: PricingPlan[] = []): PricingPlan[] {
  const seen = new Set<number>();
  const filtered = plans
    .filter((p) => p.active && isAllowedPlanAmountMinor(p.amountMinor))
    .sort((a, b) => b.amountMinor - a.amountMinor)
    .filter((p) => {
      if (seen.has(p.amountMinor)) return false;
      seen.add(p.amountMinor);
      return true;
    });
  return filtered;
}

export interface RazorpaySuccessResponse {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

export interface RazorpayFailureResponse {
  error?: {
    code?: string;
    description?: string;
    source?: string;
    step?: string;
    reason?: string;
    metadata?: {
      order_id?: string;
      payment_id?: string;
    };
  };
}

interface RazorpayInstance {
  open: () => void;
  on: (event: 'payment.failed', handler: (response: RazorpayFailureResponse) => void) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

let scriptPromise: Promise<boolean> | null = null;

export function loadRazorpayCheckoutScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (typeof window.Razorpay === 'function') return Promise.resolve(true);
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise<boolean>((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]',
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(typeof window.Razorpay === 'function'));
      existing.addEventListener('error', () => {
        scriptPromise = null;
        resolve(false);
      });
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(typeof window.Razorpay === 'function');
    script.onerror = () => {
      scriptPromise = null;
      resolve(false);
    };
    document.body.appendChild(script);
  });

  return scriptPromise;
}

export async function openRazorpayModal(
  session: CheckoutSession,
  callbacks: {
    onSuccess: (response: RazorpaySuccessResponse) => void | Promise<void>;
    onFailure?: (message: string) => void;
    onDismiss?: () => void;
  },
): Promise<void> {
  if (!isAllowedPlanAmountMinor(session.amountMinor)) {
    throw new Error('Only ₹2,399 (Full Cohort) and ₹750 (Monthly Plan) options are allowed.');
  }
  if (!session.keyId || !session.providerOrderId) {
    throw new Error(
      'Razorpay API credentials are not active on the server yet. Please ask the admin to configure RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.',
    );
  }

  const loaded = await loadRazorpayCheckoutScript();
  if (!loaded || typeof window.Razorpay !== 'function') {
    throw new Error(
      'Could not load Razorpay Checkout SDK. Please check your internet connection or ad-blocker and try again.',
    );
  }

  const rzp = new window.Razorpay({
    key: session.keyId,
    amount: session.amountMinor,
    currency: session.currency || 'INR',
    name: session.merchantName ? `SPURA · ${session.merchantName}` : RAZORPAY_MERCHANT_DISPLAY,
    description:
      session.description ||
      (session.amountMinor === 75000
        ? 'SPURA Batch 2.0 — Monthly Plan (₹750)'
        : 'SPURA Batch 2.0 — Full Cohort Plan (₹2,399)'),
    order_id: session.providerOrderId,
    prefill: {
      name: session.customerName ?? '',
      email: session.customerEmail ?? '',
      ...(session.customerPhone ? { contact: session.customerPhone } : {}),
    },
    notes: {
      gatewayHandle: session.paymentHandleUrl ?? RAZORPAY_GATEWAY_LINK,
    },
    theme: {
      color: '#F59E0B',
    },
    handler: (response: RazorpaySuccessResponse) => {
      void callbacks.onSuccess(response);
    },
    modal: {
      confirm_close: true,
      ondismiss: () => {
        callbacks.onDismiss?.();
      },
    },
  });

  rzp.on('payment.failed', (resp: RazorpayFailureResponse) => {
    const desc =
      resp?.error?.description ||
      resp?.error?.reason ||
      'Payment could not be completed. No charge was captured — you can retry anytime.';
    callbacks.onFailure?.(desc);
  });

  rzp.open();
}
