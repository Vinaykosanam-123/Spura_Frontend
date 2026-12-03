import { api } from './api';
import type { CheckoutSession } from './types';

interface RazorpaySuccessResponse {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

interface RazorpayFailureResponse {
  error?: {
    code?: string;
    description?: string;
    reason?: string;
  };
}

interface RazorpayInstance {
  open: () => void;
  on: (event: 'payment.failed', cb: (response: RazorpayFailureResponse) => void) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

let scriptPromise: Promise<boolean> | null = null;

export function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]',
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.Razorpay)));
      existing.addEventListener('error', () => {
        scriptPromise = null;
        resolve(false);
      });
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => {
      scriptPromise = null;
      resolve(false);
    };
    document.body.appendChild(script);
  });

  return scriptPromise;
}

export async function launchRazorpayModal(params: {
  orderId: string;
  session: CheckoutSession;
  onVerified: () => void | Promise<void>;
  onError: (message: string) => void;
  onDismiss?: () => void;
}): Promise<void> {
  const { orderId, session, onVerified, onError, onDismiss } = params;
  if (!session.keyId) {
    onError('Payment gateway key is missing. Please contact support.');
    return;
  }

  const loaded = await loadRazorpayScript();
  if (!loaded || !window.Razorpay) {
    onError('Could not load Razorpay Checkout. Please check your internet connection or ad-blocker.');
    return;
  }

  const rzp = new window.Razorpay({
    key: session.keyId,
    amount: session.amountMinor,
    currency: session.currency,
    name: 'SPURA',
    description: session.description || 'SPURA Cohort Enrollment',
    order_id: session.providerOrderId,
    prefill: {
      ...(session.customerName ? { name: session.customerName } : {}),
      ...(session.customerEmail ? { email: session.customerEmail } : {}),
      ...(session.customerPhone ? { contact: session.customerPhone } : {}),
    },
    theme: {
      color: '#f59e0b',
    },
    modal: {
      ondismiss: () => {
        onDismiss?.();
      },
    },
    handler: async (response: RazorpaySuccessResponse) => {
      try {
        await api.verifyOrderPayment(orderId, {
          razorpayOrderId: response.razorpay_order_id,
          razorpayPaymentId: response.razorpay_payment_id,
          razorpaySignature: response.razorpay_signature,
        });
        await onVerified();
      } catch (err: unknown) {
        onError(
          err instanceof Error
            ? err.message
            : 'Payment succeeded, and verification is processing. Check Orders & Billing in a moment.',
        );
      }
    },
  });

  rzp.on('payment.failed', (resp: RazorpayFailureResponse) => {
    onError(resp?.error?.description || 'Payment attempt did not succeed. You can retry anytime.');
  });

  rzp.open();
}
