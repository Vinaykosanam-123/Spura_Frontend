'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, type ApiError } from '@/lib/api';
import type { Batch, Enrollment, PaymentOrder, PricingPlan } from '@/lib/types';
import { batchTitle } from '@/lib/types';
import { formatPrice } from '@/lib/format';
import {
  filterAllowedPricingPlans,
  isAllowedPlanAmountMinor,
  loadRazorpayCheckoutScript,
  openRazorpayModal,
} from '@/lib/razorpay';

export default function BatchTable({
  batches,
  pricingPlans = [],
  stacked = false,
}: {
  batches: Batch[];
  pricingPlans?: PricingPlan[];
  stacked?: boolean;
}) {
  const router = useRouter();
  const activePlans = filterAllowedPricingPlans(pricingPlans);

  const [busyPlanId, setBusyPlanId] = useState<string | null>(null);
  const [verifyingPayment, setVerifyingPayment] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [createdOrderId, setCreatedOrderId] = useState<string | null>(null);
  const [enrolledBatchIds, setEnrolledBatchIds] = useState<Record<string, string>>({});
  const [ordersByBatchId, setOrdersByBatchId] = useState<Record<string, PaymentOrder>>({});
  const [signedIn, setSignedIn] = useState<boolean | null>(null);

  const autoEnrollHandled = useRef(false);
  const batchesRef = useRef(batches);
  const plansRef = useRef(activePlans);

  useEffect(() => {
    batchesRef.current = batches;
    plansRef.current = activePlans;
  }, [batches, activePlans]);

  useEffect(() => {
    void loadRazorpayCheckoutScript();
  }, []);

  const launchGatewayForOrder = useCallback(
    async (order: PaymentOrder) => {
      const session = await api.checkoutOrder(order.id);
      if (session.provider === 'sandbox') {
        router.push(`/my/orders?sandboxOrder=${encodeURIComponent(order.id)}`);
        return;
      }

      if (session.provider !== 'razorpay' || !session.keyId) {
        router.push(`/my/orders?checkoutOrder=${encodeURIComponent(order.id)}`);
        return;
      }

      await openRazorpayModal(session, {
        onSuccess: async (rzpRes) => {
          setVerifyingPayment(true);
          setErrorMsg('');
          setStatusMsg('Verifying your Razorpay payment and unlocking your classroom…');
          try {
            const verified = await api.verifyRazorpayOrder(order.id, {
              razorpayOrderId: rzpRes.razorpay_order_id,
              razorpayPaymentId: rzpRes.razorpay_payment_id,
              razorpaySignature: rzpRes.razorpay_signature,
            });
            if (order.batchId && verified.enrollment?.id) {
              setEnrolledBatchIds((prev) => ({
                ...prev,
                [order.batchId!]: verified.enrollment!.id,
              }));
            }
            setStatusMsg(
              `Payment verified! Your classroom & invoice${verified.invoice?.invoiceNumber ? ` (${verified.invoice.invoiceNumber})` : ''} are now active.`,
            );
            router.push('/my/curriculum');
          } catch (verifyErr: unknown) {
            setErrorMsg(
              verifyErr instanceof Error
                ? verifyErr.message
                : 'Payment succeeded on Razorpay, finalizing activation on your billing page…',
            );
            router.push(`/my/orders?checkoutOrder=${encodeURIComponent(order.id)}`);
          } finally {
            setVerifyingPayment(false);
          }
        },
        onFailure: (msg) => {
          setErrorMsg(msg);
        },
        onDismiss: () => {
          setStatusMsg('Checkout closed. Click either option below anytime to pay.');
        },
      });
    },
    [router],
  );

  useEffect(() => {
    let active = true;
    api
      .meOptional()
      .then(async (me) => {
        if (!active) return;
        if (!me.user) {
          setSignedIn(false);
          return;
        }
        const [enrRes, ordRes] = await Promise.allSettled([api.enrollments(), api.myOrders()]);
        if (!active) return;
        let enrolledMap: Record<string, string> = {};
        let ordMap: Record<string, PaymentOrder> = {};
        if (enrRes.status === 'fulfilled') {
          const now = Date.now();
          for (const enr of enrRes.value.enrollments ?? ([] as Enrollment[])) {
            if (
              enr.state === 'active' &&
              (!enr.accessExpiresAt || new Date(enr.accessExpiresAt).getTime() > now)
            ) {
              enrolledMap = { ...enrolledMap, [enr.batchId]: enr.id };
            }
          }
          setEnrolledBatchIds(enrolledMap);
        }
        if (ordRes.status === 'fulfilled') {
          for (const ord of ordRes.value.orders ?? []) {
            if (ord.batchId && !ordMap[ord.batchId] && ord.state !== 'refunded') {
              ordMap = { ...ordMap, [ord.batchId]: ord };
            }
          }
          setOrdersByBatchId(ordMap);
        }
        setSignedIn(true);

        // Resume checkout automatically after signup/login (?autoEnroll=<batchId>&planId=<planId>).
        if (!autoEnrollHandled.current && typeof window !== 'undefined') {
          const params = new URLSearchParams(window.location.search);
          const target = params.get('autoEnroll');
          const requestedPlanId = params.get('planId');
          if (target) {
            autoEnrollHandled.current = true;
            const targetBatch = batchesRef.current.find((x) => x.id === target);
            if (targetBatch && targetBatch.availableSeats > 0) {
              if (enrolledMap[targetBatch.id]) {
                router.push('/my/curriculum');
                return;
              }
              const existingOrder = ordMap[targetBatch.id];
              const chosenPlan =
                (requestedPlanId
                  ? plansRef.current.find(
                      (p) =>
                        p.id === requestedPlanId &&
                        p.active &&
                        (p.batchId === null || p.batchId === targetBatch.id),
                    )
                  : null) ??
                plansRef.current
                  .filter((p) => p.active && (p.batchId === null || p.batchId === targetBatch.id))
                  .sort((a, b) => b.amountMinor - a.amountMinor)[0];
              const desiredAmount = chosenPlan?.amountMinor ?? targetBatch.tuitionAmountMinor;

              params.delete('autoEnroll');
              params.delete('planId');
              const q = params.toString();
              window.history.replaceState({}, '', `${window.location.pathname}${q ? `?${q}` : ''}`);

              setBusyPlanId(chosenPlan?.id ?? targetBatch.id);
              try {
                let orderToPay: PaymentOrder;
                if (
                  existingOrder &&
                  (existingOrder.state === 'pending' || existingOrder.state === 'failed') &&
                  existingOrder.amountMinor === desiredAmount
                ) {
                  orderToPay = existingOrder;
                } else {
                  const created = await api.createOrder({
                    batchId: targetBatch.id,
                    ...(chosenPlan ? { planId: chosenPlan.id } : {}),
                  });
                  orderToPay = created.order;
                }
                if (active) {
                  setCreatedOrderId(orderToPay.id);
                  setOrdersByBatchId((prev) => ({ ...prev, [targetBatch.id]: orderToPay }));
                }
                await launchGatewayForOrder(orderToPay);
              } catch (e: unknown) {
                if (!active) return;
                const err = e as ApiError;
                setErrorMsg(err?.message ?? 'Could not open Razorpay checkout.');
              } finally {
                if (active) setBusyPlanId(null);
              }
            }
          }
        }
      })
      .catch(() => {
        if (active) setSignedIn(false);
      });
    return () => {
      active = false;
    };
  }, [router, launchGatewayForOrder]);

  if (!batches || batches.length === 0) {
    return (
      <div className="border border-stone-200 dark:border-stone-700 rounded-xl p-6 text-center text-stone-500 dark:text-stone-400">
        No open batches right now. Check back soon.
      </div>
    );
  }

  const primaryBatch = batches[0]!;
  const enrolledId = enrolledBatchIds[primaryBatch.id];
  const isBatchOpen = primaryBatch.availableSeats > 0;

  const handleDirectPay = async (b: Batch, plan: PricingPlan | null) => {
    setErrorMsg('');
    setStatusMsg('');

    if (signedIn === false) {
      const planSuffix = plan?.id ? `&planId=${encodeURIComponent(plan.id)}` : '';
      const back =
        typeof window !== 'undefined'
          ? `${window.location.pathname}?autoEnroll=${encodeURIComponent(b.id)}${planSuffix}`
          : `/courses?autoEnroll=${encodeURIComponent(b.id)}${planSuffix}`;
      router.push(`/register?next=${encodeURIComponent(back)}`);
      return;
    }

    if (enrolledBatchIds[b.id]) {
      router.push('/my/curriculum');
      return;
    }

    const desiredAmount = plan?.amountMinor ?? b.tuitionAmountMinor;
    if (!isAllowedPlanAmountMinor(desiredAmount)) {
      setErrorMsg('Please select either ₹2,399 (Full Cohort) or ₹750 (Monthly Plan).');
      return;
    }

    const existingOrder = ordersByBatchId[b.id];
    const busyKey = plan?.id ?? b.id;

    setBusyPlanId(busyKey);
    try {
      let orderToPay: PaymentOrder;
      if (
        existingOrder &&
        (existingOrder.state === 'pending' || existingOrder.state === 'failed') &&
        existingOrder.amountMinor === desiredAmount
      ) {
        orderToPay = existingOrder;
      } else {
        const { order } = await api.createOrder({
          batchId: b.id,
          ...(plan ? { planId: plan.id } : {}),
        });
        orderToPay = order;
        setOrdersByBatchId((prev) => ({ ...prev, [b.id]: order }));
      }

      setCreatedOrderId(orderToPay.id);
      await launchGatewayForOrder(orderToPay);
    } catch (e: unknown) {
      const err = e as ApiError;
      if (err?.status === 401) {
        const planSuffix = plan?.id ? `&planId=${encodeURIComponent(plan.id)}` : '';
        const nextPath =
          typeof window !== 'undefined'
            ? `${window.location.pathname}?autoEnroll=${encodeURIComponent(b.id)}${planSuffix}`
            : '/courses';
        router.push(`/login?next=${encodeURIComponent(nextPath)}`);
        return;
      }
      if (err?.code === 'EMAIL_NOT_VERIFIED') {
        setErrorMsg(
          'Please verify your email address in Account Settings before completing payment.',
        );
        return;
      }
      setErrorMsg(err?.message ?? 'Could not initiate Razorpay checkout.');
    } finally {
      setBusyPlanId(null);
    }
  };

  if (enrolledId) {
    return (
      <div className="rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm font-bold text-emerald-700 dark:text-emerald-300">
            ✓ You are enrolled in {batchTitle(primaryBatch)}
          </p>
          <p className="mt-0.5 text-xs text-stone-600 dark:text-stone-400">
            Your classroom, live classes, 12-month HD replays, and 450+ OA bank are active.
          </p>
        </div>
        <Link
          href={
            enrolledId !== 'active'
              ? `/my/curriculum?enrollmentId=${encodeURIComponent(enrolledId)}`
              : '/my/curriculum'
          }
          className="inline-flex h-10 items-center rounded-xl bg-emerald-600 hover:bg-emerald-500 px-5 text-sm font-semibold text-white transition-colors"
        >
          Go to Classroom →
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {errorMsg && (
        <div
          className="p-3.5 rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-sm text-red-700 dark:text-red-300 flex flex-wrap items-center justify-between gap-2"
          role="alert"
        >
          <span>{errorMsg}</span>
          {errorMsg.includes('Account Settings') && (
            <Link
              href="/my/settings"
              className="shrink-0 px-3 py-1 rounded-lg bg-amber-500 text-stone-950 text-xs font-semibold hover:bg-amber-400"
            >
              Verify Email →
            </Link>
          )}
        </div>
      )}

      {statusMsg && (
        <div
          className="p-3.5 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-sm text-emerald-800 dark:text-emerald-200 flex flex-wrap items-center justify-between gap-3"
          role="status"
        >
          <span>{statusMsg}</span>
          {createdOrderId && !verifyingPayment && (
            <Link
              href={`/my/orders?checkoutOrder=${encodeURIComponent(createdOrderId)}`}
              className="shrink-0 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-semibold"
            >
              View on Orders &amp; Billing →
            </Link>
          )}
        </div>
      )}

      <div className={stacked ? 'grid grid-cols-1 gap-3.5' : 'grid grid-cols-1 sm:grid-cols-2 gap-4'}>
        {activePlans.length > 0 ? (
          activePlans.map((p) => {
            const isMonthly = p.amountMinor === 75000 || p.accessMonthsDefault <= 1;
            const isBusy = busyPlanId === p.id || verifyingPayment;
            return (
              <div
                key={p.id}
                className={`rounded-2xl p-5 border flex flex-col justify-between gap-4 transition-all ${
                  isMonthly
                    ? 'border-stone-200 dark:border-white/10 bg-white dark:bg-[#0F1319]'
                    : 'border-amber-500/50 bg-amber-500/[0.06] ring-1 ring-amber-500/20'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-base font-bold text-stone-900 dark:text-stone-100">
                      {isMonthly ? 'Monthly Plan' : 'Full Cohort Plan'}
                    </span>
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wide px-2.5 py-0.5 rounded-full ${
                        isMonthly
                          ? 'bg-stone-200/80 dark:bg-white/10 text-stone-700 dark:text-stone-300'
                          : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                      }`}
                    >
                      {isMonthly ? 'Flexible' : 'Best Value'}
                    </span>
                  </div>
                  <p className="mt-2 text-2xl font-extrabold text-amber-600 dark:text-amber-400">
                    {formatPrice(p.amountMinor, p.currency)}/-
                    <span className="text-xs font-medium text-stone-500 dark:text-stone-400">
                      {isMonthly ? ' / month' : ' one-time'}
                    </span>
                  </p>
                  <p className="mt-1.5 text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
                    {isMonthly
                      ? '1-month full access · live classes, HD replays & 450+ OA bank'
                      : `${p.accessMonthsDefault} months full access · all live classes, 12-month HD replays & 450+ OA bank`}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={!isBatchOpen || isBusy}
                  onClick={() => void handleDirectPay(primaryBatch, p)}
                  className={`w-full h-11 rounded-xl font-bold text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                    isMonthly
                      ? 'bg-stone-900 hover:bg-stone-800 dark:bg-white dark:hover:bg-stone-200 text-white dark:text-stone-950'
                      : 'bg-amber-500 hover:bg-amber-400 text-stone-950'
                  }`}
                >
                  {verifyingPayment
                    ? 'Verifying payment…'
                    : busyPlanId === p.id
                      ? 'Opening Razorpay…'
                      : !isBatchOpen
                        ? 'Batch Full'
                        : `Pay ${formatPrice(p.amountMinor, p.currency)}/- →`}
                </button>
              </div>
            );
          })
        ) : (
          <div className="sm:col-span-2 rounded-2xl p-5 border border-amber-500/40 bg-white dark:bg-[#0F1319] flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-base font-bold text-stone-900 dark:text-stone-100">
                {batchTitle(primaryBatch)}
              </p>
              <p className="mt-1 text-xl font-extrabold text-amber-600 dark:text-amber-400">
                {formatPrice(primaryBatch.tuitionAmountMinor, primaryBatch.currency)}/-
              </p>
            </div>
            <button
              type="button"
              disabled={!isBatchOpen || busyPlanId === primaryBatch.id || verifyingPayment}
              onClick={() => void handleDirectPay(primaryBatch, null)}
              className="h-11 px-6 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-sm disabled:opacity-50"
            >
              {busyPlanId === primaryBatch.id
                ? 'Opening Razorpay…'
                : !isBatchOpen
                  ? 'Batch Full'
                  : `Pay ${formatPrice(primaryBatch.tuitionAmountMinor, primaryBatch.currency)}/- →`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
