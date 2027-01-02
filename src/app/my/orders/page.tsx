'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, type ApiError } from '@/lib/api';
import type { CheckoutSession, Enrollment, Invoice, PaymentOrder, PricingPlan, Refund } from '@/lib/types';
import { formatDate, formatDateTime, formatPrice } from '@/lib/format';
import Empty from '@/components/Empty';
import {
  RAZORPAY_GATEWAY_LINK,
  filterAllowedPricingPlans,
  loadRazorpayCheckoutScript,
  openRazorpayModal,
} from '@/lib/razorpay';

function stateBadgeClass(state: string): string {
  switch (state) {
    case 'paid':
      return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30';
    case 'submitted':
      return 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30';
    case 'failed':
      return 'bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/30';
    default:
      return 'bg-stone-200/70 dark:bg-white/10 text-stone-700 dark:text-stone-300';
  }
}

function stateLabel(state: string): string {
  switch (state) {
    case 'pending':
      return 'Unpaid · Ready for Razorpay';
    case 'submitted':
      return 'Pending Verification';
    case 'paid':
      return 'Paid & Active ✓';
    case 'failed':
      return 'Payment Failed · Retry';
    case 'expired':
      return 'Expired · Select Option';
    default:
      return state;
  }
}

export default function OrdersAndBillingPage() {
  const router = useRouter();
  const [orders, setOrders] = useState<PaymentOrder[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [refunds, setRefunds] = useState<Refund[]>([]);
  const [availablePlans, setAvailablePlans] = useState<PricingPlan[]>([]);
  const [defaultBatchId, setDefaultBatchId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [checkoutInfo, setCheckoutInfo] = useState<CheckoutSession | null>(null);
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const [payingOrderId, setPayingOrderId] = useState<string | null>(null);
  const [upgradeBusy, setUpgradeBusy] = useState<'upgrade_full' | 'renew_monthly' | null>(null);
  const [switchingPlan, setSwitchingPlan] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const checkoutReqSeq = useRef(0);
  const invoiceReqSeq = useRef(0);

  useEffect(() => {
    void loadRazorpayCheckoutScript();
  }, []);

  const loadAll = useCallback(async () => {
    const [ordRes, enrRes, invRes, refRes, catalogRes] = await Promise.all([
      api.myOrders(),
      api.enrollments().catch(() => ({ enrollments: [] as Enrollment[] })),
      api.myInvoices().catch(() => ({ invoices: [] as Invoice[] })),
      api.myRefunds().catch(() => ({ refunds: [] as Refund[] })),
      api
        .courseDetail('complete-placement-batch-2')
        .catch(() => null),
    ]);
    const nextOrders = ordRes.orders ?? [];
    setOrders(nextOrders);
    setEnrollments(enrRes.enrollments ?? []);
    setInvoices(invRes.invoices ?? []);
    setRefunds(refRes.refunds ?? []);
    if (catalogRes) {
      setAvailablePlans(filterAllowedPricingPlans(catalogRes.pricingPlans ?? []));
      if (catalogRes.batches?.[0]?.id) {
        setDefaultBatchId(catalogRes.batches[0].id);
      }
    }
    return nextOrders;
  }, []);

  const loadCheckoutSession = useCallback(async (orderId: string) => {
    const seq = ++checkoutReqSeq.current;
    const session = await api.checkoutOrder(orderId);
    if (seq === checkoutReqSeq.current) {
      setActiveOrderId(orderId);
      setCheckoutInfo(session);
    }
    return session;
  }, []);

  useEffect(() => {
    let active = true;
    loadAll()
      .then(async (loadedOrders) => {
        if (!active) return;

        let targetOrderId: string | null = null;
        let sandboxOrderId: string | null = null;
        if (typeof window !== 'undefined') {
          const params = new URLSearchParams(window.location.search);
          sandboxOrderId = params.get('sandboxOrder');
          targetOrderId =
            params.get('checkoutOrder') ??
            params.get('manualOrder') ??
            sandboxOrderId;
          if (targetOrderId) {
            params.delete('checkoutOrder');
            params.delete('manualOrder');
            params.delete('sandboxOrder');
            params.delete('providerOrderId');
            params.delete('ref');
            const nextQuery = params.toString();
            window.history.replaceState(
              {},
              '',
              `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ''}`,
            );
          }
        }

        if (!targetOrderId) {
          const unpaidOrder = loadedOrders.find(
            (o) => o.state === 'pending' || o.state === 'failed',
          );
          if (unpaidOrder) {
            targetOrderId = unpaidOrder.id;
          }
        }

        if (targetOrderId) {
          try {
            await loadCheckoutSession(targetOrderId);
          } catch (err: unknown) {
            if (active) {
              setError(
                err instanceof Error ? err.message : 'Could not load Razorpay checkout session.',
              );
            }
          }
        }
      })
      .catch((e: unknown) => {
        if (!active) return;
        if ((e as ApiError)?.status === 401) {
          router.push('/login');
          return;
        }
        setError(e instanceof Error ? e.message : 'Failed to load billing details.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [router, loadAll, loadCheckoutSession]);

  const handlePayWithRazorpay = async (orderId: string) => {
    setError('');
    setSuccessMsg('');
    setPayingOrderId(orderId);
    try {
      const session =
        checkoutInfo && activeOrderId === orderId
          ? checkoutInfo
          : await loadCheckoutSession(orderId);

      if (session.provider === 'sandbox') {
        await api.sandboxCompleteOrder(orderId);
        await loadAll();
        setCheckoutInfo(null);
        setActiveOrderId(null);
        setSuccessMsg('Sandbox payment completed! Your enrollment and invoice are now active.');
        return;
      }

      await openRazorpayModal(session, {
        onSuccess: async (rzpRes) => {
          setPayingOrderId(orderId);
          setError('');
          try {
            const verified = await api.verifyRazorpayOrder(orderId, {
              razorpayOrderId: rzpRes.razorpay_order_id,
              razorpayPaymentId: rzpRes.razorpay_payment_id,
              razorpaySignature: rzpRes.razorpay_signature,
            });
            await loadAll();
            setCheckoutInfo(null);
            setActiveOrderId(null);
            setSuccessMsg(
              `Payment confirmed via Razorpay (${rzpRes.razorpay_payment_id})! Your cohort classroom${verified.invoice?.invoiceNumber ? ` and official tax invoice #${verified.invoice.invoiceNumber}` : ''} are active immediately.`,
            );
          } catch (verifyErr: unknown) {
            setError(
              verifyErr instanceof Error
                ? verifyErr.message
                : 'Could not verify payment signature. Please refresh in a few seconds.',
            );
          } finally {
            setPayingOrderId(null);
          }
        },
        onFailure: (msg) => {
          setError(msg);
          setPayingOrderId(null);
        },
        onDismiss: () => {
          setPayingOrderId(null);
        },
      });
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not open Razorpay checkout.');
      setPayingOrderId(null);
    }
  };

  const handleSwitchPlanOption = async (plan: PricingPlan) => {
    const activeOrd = orders.find((o) => o.id === activeOrderId) ?? orders[0];
    const targetBatchId = activeOrd?.batchId ?? plan.batchId ?? defaultBatchId;
    if (!targetBatchId) {
      router.push('/courses/complete-placement-batch-2');
      return;
    }
    if (checkoutInfo && checkoutInfo.amountMinor === plan.amountMinor) {
      return;
    }

    setError('');
    setSuccessMsg('');
    setSwitchingPlan(true);
    try {
      const { order } = await api.createOrder({
        batchId: targetBatchId,
        planId: plan.id,
      });
      await loadAll();
      await loadCheckoutSession(order.id);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not switch payment plan option.');
    } finally {
      setSwitchingPlan(false);
    }
  };

  const viewInvoice = async (invoiceId: string) => {
    setError('');
    const seq = ++invoiceReqSeq.current;
    try {
      const { invoice } = await api.myInvoiceDetail(invoiceId);
      if (seq === invoiceReqSeq.current) {
        setSelectedInvoice(invoice);
      }
    } catch (e: unknown) {
      if (seq === invoiceReqSeq.current) {
        setError(e instanceof Error ? e.message : 'Could not load invoice details.');
      }
    }
  };

  const handleUpgradeOrRenew = async (
    batchId: string,
    mode: 'upgrade_full' | 'renew_monthly',
  ) => {
    setError('');
    setSuccessMsg('');
    setUpgradeBusy(mode);
    try {
      const { order } = await api.createOrder({ batchId, mode });
      await loadAll();
      await loadCheckoutSession(order.id);
      setUpgradeBusy(null);
      await handlePayWithRazorpay(order.id);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not initiate upgrade checkout.');
      setUpgradeBusy(null);
    }
  };

  const hasPaidOrder = orders.some((o) => o.state === 'paid');
  const nowMs = Date.now();
  const activeEnrollment =
    enrollments.find(
      (e) =>
        e.state === 'active' &&
        Boolean(e.accessExpiresAt) &&
        new Date(e.accessExpiresAt!).getTime() > nowMs,
    ) ?? null;
  const activeRemainingDays = activeEnrollment?.accessExpiresAt
    ? Math.max(
        0,
        Math.ceil(
          (new Date(activeEnrollment.accessExpiresAt).getTime() - nowMs) /
            (1000 * 60 * 60 * 24),
        ),
      )
    : null;
  const isShortTermEnrollment =
    activeEnrollment !== null && activeRemainingDays !== null && activeRemainingDays <= 180;

  // Compute completed ₹750 monthly payments (including manual UPI Month-1 enrollment)
  const paidMonthlyOrders = activeEnrollment
    ? orders.filter(
        (o) =>
          o.state === 'paid' &&
          o.amountMinor === 75000 &&
          (!o.batchId || o.batchId === activeEnrollment.batchId),
      )
    : [];
  let completedMonthlyPayments = paidMonthlyOrders.length;
  if (activeEnrollment) {
    if (completedMonthlyPayments === 0) {
      completedMonthlyPayments = 1; // Manual UPI Month-1 enrollment
    } else if (activeEnrollment.activatedAt) {
      const earliestPaidMs = Math.min(
        ...paidMonthlyOrders.map((o) => new Date(o.createdAt).getTime()),
      );
      if (new Date(activeEnrollment.activatedAt).getTime() < earliestPaidMs - 60 * 60 * 1000) {
        completedMonthlyPayments += 1;
      }
    }
  }
  const daysSinceActivation = activeEnrollment?.activatedAt
    ? (nowMs - new Date(activeEnrollment.activatedAt).getTime()) / (1000 * 60 * 60 * 24)
    : 0;
  // ₹1,650 one-time upgrade is ONLY available after Month 1 (within the first 2 months)
  const canUpgradeOneTime =
    isShortTermEnrollment && completedMonthlyPayments <= 1 && daysSinceActivation <= 60;
  const nextMonthlyNumber = Math.min(4, completedMonthlyPayments + 1);
  const remainingMonthlyCount = Math.max(0, 4 - completedMonthlyPayments);
  const gatewayUrl = checkoutInfo?.paymentHandleUrl || RAZORPAY_GATEWAY_LINK;

  return (
    <main className="mx-auto w-full max-w-4xl px-4 sm:px-6 py-10">
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold tracking-tight text-stone-900 dark:text-stone-50">
            Orders &amp; billing
          </h1>
          <p className="mt-2 text-[15px] text-stone-600 dark:text-stone-400">
            Choose either <strong>₹2,399</strong> (Full Cohort · 12 months) or <strong>₹750</strong>{' '}
            (Monthly · 1 month) and pay securely via Razorpay for instant activation.
          </p>
        </div>
        <Link
          href="/courses"
          className="inline-flex h-9 items-center rounded-xl border border-stone-200 dark:border-white/10 px-3.5 text-sm font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-white/5 transition-colors"
        >
          Browse courses
        </Link>
      </div>

      {error && (
        <div
          className="mt-6 p-3.5 rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-sm text-red-700 dark:text-red-300"
          role="alert"
        >
          {error}
        </div>
      )}

      {successMsg && (
        <div
          className="mt-6 p-3.5 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/30 text-sm text-emerald-900 dark:text-emerald-200 flex flex-wrap items-center justify-between gap-3"
          role="status"
        >
          <span>{successMsg}</span>
          {hasPaidOrder && (
            <Link
              href="/my/curriculum"
              className="shrink-0 px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-semibold"
            >
              Go to Classroom →
            </Link>
          )}
        </div>
      )}

      {isShortTermEnrollment && activeEnrollment && (
        <section
          className="mt-6 rounded-2xl border border-amber-500/40 bg-gradient-to-br from-amber-500/[0.08] via-white to-white dark:from-amber-500/[0.10] dark:via-[#0D1117] dark:to-[#0D1117] p-6 space-y-5"
          aria-label="Upgrade or continue monthly plan"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 border border-amber-500/30 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                  Monthly Plan · {completedMonthlyPayments}/4 Paid · {activeRemainingDays} day
                  {activeRemainingDays === 1 ? '' : 's'} left
                </span>
                <span className="text-xs text-stone-500 dark:text-stone-400">
                  Valid until <strong>{formatDate(activeEnrollment.accessExpiresAt)}</strong>
                </span>
              </div>

              <h2 className="text-xl font-bold text-stone-900 dark:text-white">
                {canUpgradeOneTime
                  ? 'Upgrade to Full 1-Year Cohort (₹1,650) or Continue Monthly'
                  : remainingMonthlyCount === 1
                    ? 'Final Monthly Payment (4 of 4) — Unlocks Full 1-Year Access!'
                    : `Monthly Installment ${nextMonthlyNumber} of 4 — Complete 4 Payments for 1-Year Access`}
              </h2>

              <p className="text-sm text-stone-600 dark:text-stone-400">
                {canUpgradeOneTime ? (
                  <>
                    After Month 1, you can either pay a one-time upgrade of <strong>₹1,650</strong>{' '}
                    to unlock <strong>12 full months</strong> immediately (available only within your
                    first 2 months), or continue at <strong>₹750/month</strong> for 3 more months —
                    your <strong>4th ₹750 payment automatically unlocks full 1-year access</strong>.
                  </>
                ) : (
                  <>
                    You have completed <strong>{completedMonthlyPayments} of 4</strong> monthly
                    payments for <strong>{activeEnrollment.courseTitle ?? 'Batch 2.0'}</strong>.
                    Complete {remainingMonthlyCount} more payment
                    {remainingMonthlyCount === 1 ? '' : 's'} of <strong>₹750</strong> and your
                    account will automatically unlock <strong>full 1-year access</strong>!
                  </>
                )}
              </p>
            </div>
          </div>

          {/* 4-Month Installment Progress Tracker */}
          <div className="grid grid-cols-4 gap-2">
            {[1, 2, 3, 4].map((step) => {
              const done = step <= completedMonthlyPayments;
              const isNext = step === nextMonthlyNumber;
              return (
                <div
                  key={step}
                  className={`rounded-xl border px-3 py-2 text-center transition-colors ${
                    done
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      : isNext
                        ? 'border-amber-500/50 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                        : 'border-stone-200 dark:border-white/10 bg-stone-50/70 dark:bg-white/[0.02] text-stone-400'
                  }`}
                >
                  <p className="text-[11px] font-bold uppercase tracking-wider">
                    Month {step} {done ? '✓' : ''}
                  </p>
                  <p className="text-[11px] mt-0.5">
                    {step === 4 ? '₹750 → 1 Yr' : '₹750'}
                  </p>
                </div>
              );
            })}
          </div>

          <div className={`grid gap-3 ${canUpgradeOneTime ? 'sm:grid-cols-2' : 'sm:grid-cols-1'}`}>
            {canUpgradeOneTime && (
              <button
                type="button"
                disabled={upgradeBusy !== null || payingOrderId !== null}
                onClick={() => handleUpgradeOrRenew(activeEnrollment.batchId, 'upgrade_full')}
                className="flex flex-col items-start text-left rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-60 px-4 py-3.5 text-stone-950 transition-colors shadow-sm"
              >
                <span className="text-sm font-extrabold">
                  {upgradeBusy === 'upgrade_full'
                    ? 'Opening Razorpay…'
                    : 'Upgrade to Full 1-Year Cohort · ₹1,650 →'}
                </span>
                <span className="mt-0.5 text-xs font-medium text-stone-900/80">
                  One-time offer after Month 1 · Save ₹600 vs 4-month plan
                </span>
              </button>
            )}

            <button
              type="button"
              disabled={upgradeBusy !== null || payingOrderId !== null}
              onClick={() => handleUpgradeOrRenew(activeEnrollment.batchId, 'renew_monthly')}
              className={`flex flex-col items-start text-left rounded-xl px-4 py-3.5 disabled:opacity-60 transition-colors ${
                canUpgradeOneTime
                  ? 'border border-stone-300 dark:border-white/15 bg-white dark:bg-[#06080B] hover:border-amber-500 text-stone-900 dark:text-white'
                  : 'bg-amber-500 hover:bg-amber-400 text-stone-950 shadow-sm'
              }`}
            >
              <span className="text-sm font-extrabold">
                {upgradeBusy === 'renew_monthly'
                  ? 'Opening Razorpay…'
                  : nextMonthlyNumber === 4
                    ? 'Pay Final Month (4 of 4) · ₹750 → Unlock 1-Year Access'
                    : `Continue Monthly (Month ${nextMonthlyNumber} of 4) · ₹750`}
              </span>
              <span
                className={`mt-0.5 text-xs ${
                  canUpgradeOneTime
                    ? 'text-stone-500 dark:text-stone-400'
                    : 'font-medium text-stone-900/80'
                }`}
              >
                {nextMonthlyNumber === 4
                  ? 'Final installment — automatically grants full 1-year cohort access!'
                  : `Stacks +1 month on top of ${formatDate(activeEnrollment.accessExpiresAt)} (zero days lost)`}
              </span>
            </button>
          </div>
        </section>
      )}

      {checkoutInfo && activeOrderId && (!hasPaidOrder || isShortTermEnrollment) && (
        <section
          className="mt-6 card-calm rounded-2xl p-6 border-l-4 border-l-amber-500 space-y-5"
          aria-label="Razorpay gateway checkout"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-amber-600 dark:text-amber-400">
                Razorpay Secure Gateway · Order {checkoutInfo.providerOrderId}
              </p>
              <h2 className="mt-1 text-2xl font-bold text-stone-900 dark:text-stone-100">
                Amount Locked: {formatPrice(checkoutInfo.amountMinor, checkoutInfo.currency)}
              </h2>
              {checkoutInfo.description && (
                <p className="mt-0.5 text-sm text-stone-500 dark:text-stone-400">
                  {checkoutInfo.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setCheckoutInfo(null);
                setActiveOrderId(null);
              }}
              className="text-xs text-stone-500 hover:text-stone-900 dark:hover:text-white"
            >
              Close ✕
            </button>
          </div>

          {/* Strictly 2 Allowed Payment Options Switcher (₹2,399 vs ₹750) */}
          {availablePlans.length > 0 && (
            <div className="space-y-2" role="radiogroup" aria-label="Allowed payment options">
              <p className="text-xs font-semibold uppercase tracking-wide text-stone-500 dark:text-stone-400">
                Allowed Payment Options (₹2,399 or ₹750 only)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {availablePlans.map((plan) => {
                  const isCurrent = checkoutInfo.amountMinor === plan.amountMinor;
                  const isMonthly = plan.amountMinor === 75000 || plan.accessMonthsDefault <= 1;
                  return (
                    <button
                      key={plan.id}
                      type="button"
                      role="radio"
                      aria-checked={isCurrent}
                      disabled={switchingPlan}
                      onClick={() => void handleSwitchPlanOption(plan)}
                      className={`text-left rounded-xl p-4 border transition-all disabled:opacity-60 ${
                        isCurrent
                          ? 'border-amber-500 bg-amber-500/10 ring-2 ring-amber-500/30'
                          : 'border-stone-200 dark:border-white/10 bg-white dark:bg-[#0F1319] hover:border-amber-500/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-stone-900 dark:text-stone-100">
                          {isMonthly ? 'Monthly Plan' : 'Full Cohort Plan'}
                        </span>
                        <span
                          className={`text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full ${
                            isMonthly
                              ? 'bg-stone-200/80 dark:bg-white/10 text-stone-700 dark:text-stone-300'
                              : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                          }`}
                        >
                          {isCurrent ? 'Selected' : isMonthly ? 'Flexible' : 'Best Value'}
                        </span>
                      </div>
                      <p className="mt-1 text-xl font-extrabold text-amber-600 dark:text-amber-400">
                        {formatPrice(plan.amountMinor, plan.currency)}
                        <span className="text-xs font-medium text-stone-500 dark:text-stone-400">
                          {isMonthly ? ' / month' : ' one-time'}
                        </span>
                      </p>
                      <p className="mt-0.5 text-xs text-stone-600 dark:text-stone-400">
                        {isMonthly
                          ? '1-month full access · live classes, recordings & 450+ OA bank'
                          : '12 months full access · all live classes, HD replays & 450+ OA bank'}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div
            className="grid gap-2.5 sm:grid-cols-3 rounded-xl border border-emerald-500/30 bg-emerald-500/[0.08] p-3.5 text-xs"
            aria-label="Razorpay gateway guarantees"
          >
            <p className="flex items-start gap-2 text-stone-800 dark:text-stone-200">
              <span className="text-emerald-600 dark:text-emerald-400 font-bold">⚡</span>
              <span>
                <strong>Instant Activation</strong> — classroom, 450+ OA sheet &amp; recordings unlock
                the second payment completes.
              </span>
            </p>
            <p className="flex items-start gap-2 text-stone-800 dark:text-stone-200">
              <span className="text-emerald-600 dark:text-emerald-400 font-bold">🔒</span>
              <span>
                <strong>Price-Locked Order</strong> — UPI (GPay, PhonePe, Paytm), Cards &amp;
                NetBanking via Razorpay.
              </span>
            </p>
            <p className="flex items-start gap-2 text-stone-800 dark:text-stone-200">
              <span className="text-emerald-600 dark:text-emerald-400 font-bold">₹</span>
              <span>
                <strong>Instant Invoice + 7-Day Refund.</strong>{' '}
                <Link
                  href="/refund-policy"
                  className="underline underline-offset-2 hover:text-amber-600"
                >
                  Refund policy
                </Link>
              </span>
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <button
              type="button"
              disabled={payingOrderId === activeOrderId || switchingPlan}
              onClick={() => void handlePayWithRazorpay(activeOrderId)}
              className="inline-flex h-12 items-center justify-center rounded-xl bg-amber-500 hover:bg-amber-400 px-6 text-sm font-bold text-stone-950 transition-colors disabled:opacity-50"
            >
              {payingOrderId === activeOrderId
                ? 'Processing Razorpay Checkout…'
                : switchingPlan
                  ? 'Updating option…'
                  : `Pay ${formatPrice(checkoutInfo.amountMinor, checkoutInfo.currency)} with Razorpay →`}
            </button>

            <div className="text-xs text-stone-500 dark:text-stone-400">
              Verified Razorpay Merchant:{' '}
              <strong className="text-stone-800 dark:text-stone-200">
                {checkoutInfo.merchantName ?? 'KOSANAM VINAY'}
              </strong>{' '}
              (
              <a
                href={gatewayUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-2 hover:text-amber-600"
              >
                {gatewayUrl.replace('https://', '')}
              </a>
              )
            </div>
          </div>
        </section>
      )}

      {selectedInvoice && (
        <section className="mt-6 card-calm rounded-2xl p-6" aria-label="Invoice detail">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-stone-500 dark:text-stone-400">
                Invoice #{selectedInvoice.invoiceNumber}
              </p>
              <h2 className="mt-1 text-lg font-semibold text-stone-900 dark:text-stone-100">
                Total: {formatPrice(selectedInvoice.amountMinor, selectedInvoice.currency)}
              </h2>
              <p className="mt-1 text-xs text-stone-500">
                Tax included: {formatPrice(selectedInvoice.taxAmountMinor, selectedInvoice.currency)}{' '}
                · Status: <span className="uppercase font-medium">{selectedInvoice.status}</span> ·
                Issued: {formatDateTime(selectedInvoice.issuedAt)}
              </p>
              <p className="mt-1 text-xs text-stone-500 font-mono">
                Order ID: {selectedInvoice.orderId}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedInvoice(null)}
              className="text-xs text-stone-500 hover:text-stone-900 dark:hover:text-white"
            >
              Close
            </button>
          </div>
        </section>
      )}

      {loading ? (
        <p className="mt-8 text-sm text-stone-500">Loading billing history…</p>
      ) : (
        <div className="mt-8 space-y-10">
          <section aria-label="Payment orders">
            <h2 className="text-[17px] font-semibold tracking-tight text-stone-900 dark:text-stone-50 mb-3">
              Orders ({orders.length})
            </h2>
            {orders.length === 0 ? (
              <Empty
                title="No orders yet"
                hint="Choose ₹2,399 (Full Cohort) or ₹750 (Monthly Plan) on the Batch 2.0 page to enroll via Razorpay."
                cta={{ label: 'View Batch 2.0 options', href: '/courses/complete-placement-batch-2' }}
              />
            ) : (
              <div className="overflow-x-auto card-calm rounded-2xl">
                <table className="w-full text-sm text-left">
                  <thead className="border-b border-stone-200 dark:border-white/10 text-stone-500 dark:text-stone-400 text-xs uppercase">
                    <tr>
                      <th className="px-4 py-3">Order &amp; Payment ID</th>
                      <th className="px-4 py-3">Option</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Created</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 dark:divide-white/10">
                    {orders.map((o) => (
                      <tr key={o.id}>
                        <td className="px-4 py-3">
                          <div className="font-mono text-xs font-semibold text-stone-900 dark:text-stone-100">
                            {o.providerOrderId}
                          </div>
                          {o.utrNumber && (
                            <div className="text-xs font-mono text-emerald-700 dark:text-emerald-400">
                              Payment ID: {o.utrNumber}
                            </div>
                          )}
                          {o.state === 'failed' && o.reviewNote && (
                            <div className="mt-1 text-xs text-red-600 dark:text-red-400">
                              Note: {o.reviewNote}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap font-semibold">
                          {formatPrice(o.amountMinor, o.currency)}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-block whitespace-nowrap text-xs font-semibold uppercase tracking-wide px-2.5 py-0.5 rounded-full ${stateBadgeClass(o.state)}`}
                          >
                            {stateLabel(o.state)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-stone-500 whitespace-nowrap text-xs">
                          {formatDateTime(o.createdAt)}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          {o.state === 'paid' ? (
                            <Link
                              href="/my/curriculum"
                              className="px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 text-xs font-semibold"
                            >
                              Classroom →
                            </Link>
                          ) : o.state === 'pending' || o.state === 'failed' ? (
                            <button
                              type="button"
                              disabled={payingOrderId === o.id}
                              onClick={() => void handlePayWithRazorpay(o.id)}
                              className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-semibold transition-colors disabled:opacity-50"
                            >
                              {payingOrderId === o.id ? 'Opening…' : 'Pay with Razorpay →'}
                            </button>
                          ) : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section aria-label="Tax invoices">
            <h2 className="text-[17px] font-semibold tracking-tight text-stone-900 dark:text-stone-50 mb-3">
              Invoices ({invoices.length})
            </h2>
            {invoices.length === 0 ? (
              <p className="text-sm text-stone-500">
                Your official SPURA tax invoice is issued automatically as soon as your Razorpay
                payment succeeds.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {invoices.map((inv) => (
                  <li
                    key={inv.id}
                    className="card-calm rounded-2xl px-5 py-4 flex items-center justify-between gap-4"
                  >
                    <div>
                      <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                        {inv.invoiceNumber} · {formatPrice(inv.amountMinor, inv.currency)}
                      </p>
                      <p className="text-xs text-stone-500">
                        Issued {formatDateTime(inv.issuedAt)} · Status: {inv.status}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => viewInvoice(inv.id)}
                      className="px-3 py-1.5 rounded-xl border border-stone-200 dark:border-white/10 text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-white/5"
                    >
                      Inspect
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {refunds.length > 0 && (
            <section aria-label="Refunds">
              <h2 className="text-[17px] font-semibold tracking-tight text-stone-900 dark:text-stone-50 mb-3">
                Refunds ({refunds.length})
              </h2>
              <ul className="space-y-2.5">
                {refunds.map((r) => (
                  <li
                    key={r.id}
                    className="card-calm rounded-2xl px-5 py-4 flex items-center justify-between gap-4"
                  >
                    <div>
                      <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                        {formatPrice(r.amountMinor, r.currency)} · {r.reason}
                      </p>
                      <p className="text-xs text-stone-500">
                        Order {r.orderId} · {formatDateTime(r.createdAt)}
                      </p>
                    </div>
                    <span className="text-xs font-semibold uppercase px-2.5 py-0.5 rounded-full bg-stone-200/70 dark:bg-white/10 text-stone-700 dark:text-stone-300">
                      {r.status}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </main>
  );
}
