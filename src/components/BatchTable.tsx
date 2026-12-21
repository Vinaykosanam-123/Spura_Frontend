'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, type ApiError } from '@/lib/api';
import type { Batch, Enrollment, PaymentOrder, PricingPlan } from '@/lib/types';
import { batchEnd, batchStart, batchTitle } from '@/lib/types';
import { formatDate, formatPrice } from '@/lib/format';
import {
  RAZORPAY_GATEWAY_LINK,
  filterAllowedPricingPlans,
  isAllowedPlanAmountMinor,
  loadRazorpayCheckoutScript,
  openRazorpayModal,
} from '@/lib/razorpay';

export default function BatchTable({
  batches,
  pricingPlans = [],
}: {
  batches: Batch[];
  pricingPlans?: PricingPlan[];
}) {
  const router = useRouter();
  const activePlans = filterAllowedPricingPlans(pricingPlans);
  const [selectedPlanId, setSelectedPlanId] = useState<string>(activePlans[0]?.id ?? '');
  const selectedPlan =
    activePlans.find((p) => p.id === selectedPlanId) ?? activePlans[0] ?? null;

  const [busyBatchId, setBusyBatchId] = useState<string | null>(null);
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

  // Preload Razorpay Checkout script in the background for instant modal opening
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
              `Payment verified! Your Batch 2.0 classroom & tax invoice${verified.invoice?.invoiceNumber ? ` (${verified.invoice.invoiceNumber})` : ''} are now active.`,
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
          setStatusMsg(
            'Checkout window closed. Click Pay with Razorpay below anytime to complete enrollment.',
          );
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

              setBusyBatchId(targetBatch.id);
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
                if (active) setBusyBatchId(null);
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

  const handleEnroll = async (b: Batch) => {
    setErrorMsg('');
    setStatusMsg('');

    if (signedIn === false) {
      const planSuffix = selectedPlan?.id ? `&planId=${encodeURIComponent(selectedPlan.id)}` : '';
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

    const applicablePlan = activePlans.find(
      (p) =>
        p.id === (selectedPlan?.id ?? '') &&
        p.active &&
        (p.batchId === null || p.batchId === b.id),
    );
    const desiredAmount = applicablePlan?.amountMinor ?? b.tuitionAmountMinor;
    if (!isAllowedPlanAmountMinor(desiredAmount)) {
      setErrorMsg('Please select either ₹2,399 (Full Cohort) or ₹750 (Monthly Plan).');
      return;
    }

    const existingOrder = ordersByBatchId[b.id];

    setBusyBatchId(b.id);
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
          ...(applicablePlan ? { planId: applicablePlan.id } : {}),
        });
        orderToPay = order;
        setOrdersByBatchId((prev) => ({ ...prev, [b.id]: order }));
      }

      setCreatedOrderId(orderToPay.id);
      await launchGatewayForOrder(orderToPay);
    } catch (e: unknown) {
      const err = e as ApiError;
      if (err?.status === 401) {
        const nextPath =
          typeof window !== 'undefined'
            ? `${window.location.pathname}?autoEnroll=${encodeURIComponent(b.id)}`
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
      setBusyBatchId(null);
    }
  };

  return (
    <div className="space-y-4">
      {activePlans.length > 0 && (
        <div className="space-y-2.5" role="radiogroup" aria-label="Choose payment option">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-stone-500 dark:text-stone-400">
              Choose 1 of 2 Price-Locked Options
            </p>
            <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
              🔒 Secured by Razorpay ({RAZORPAY_GATEWAY_LINK.replace('https://', '')})
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {activePlans.map((p) => {
              const isSelected = (selectedPlan?.id ?? '') === p.id;
              const isMonthly = p.amountMinor === 75000 || p.accessMonthsDefault <= 1;
              return (
                <button
                  key={p.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => setSelectedPlanId(p.id)}
                  className={`text-left rounded-xl p-4 border transition-all ${
                    isSelected
                      ? 'border-amber-500 bg-amber-500/10 ring-2 ring-amber-500/30'
                      : 'border-stone-200 dark:border-white/10 bg-white dark:bg-[#0F1319] hover:border-amber-500/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-stone-900 dark:text-stone-100">
                      {isMonthly ? 'Monthly Plan (₹750)' : 'Full Cohort Plan (₹2,399)'}
                    </span>
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full ${
                        isMonthly
                          ? 'bg-stone-200/80 dark:bg-white/10 text-stone-700 dark:text-stone-300'
                          : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                      }`}
                    >
                      {isMonthly ? 'Flexible' : 'Best Value'}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xl font-extrabold text-amber-600 dark:text-amber-400">
                    {formatPrice(p.amountMinor, p.currency)}
                    {isMonthly ? (
                      <span className="text-xs font-medium text-stone-500 dark:text-stone-400">
                        {' '}
                        / month
                      </span>
                    ) : (
                      <span className="text-xs font-medium text-stone-500 dark:text-stone-400">
                        {' '}
                        one-time
                      </span>
                    )}
                  </p>
                  <p className="mt-1 text-xs text-stone-600 dark:text-stone-400">
                    {isMonthly
                      ? '1-month full access · instant Razorpay activation'
                      : `${p.accessMonthsDefault} months full access · all live classes, replays & 450+ OA bank`}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      )}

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

      <div className="overflow-x-auto border border-stone-200 dark:border-white/10 rounded-xl">
        <table className="w-full text-sm text-left">
          <thead className="bg-stone-50 dark:bg-[#161B24] text-stone-600 dark:text-slate-300">
            <tr>
              <th className="px-4 py-3 font-medium">Batch</th>
              <th className="px-4 py-3 font-medium">Dates</th>
              <th className="px-4 py-3 font-medium">Selected Option</th>
              <th className="px-4 py-3 font-medium">Seats</th>
              <th className="px-4 py-3 font-medium text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-200 dark:divide-white/10 bg-white dark:bg-[#0F1319]">
            {batches.map((b) => {
              const enrolledId = enrolledBatchIds[b.id];
              const displayAmount =
                selectedPlan && (selectedPlan.batchId === null || selectedPlan.batchId === b.id)
                  ? selectedPlan.amountMinor
                  : b.tuitionAmountMinor;
              const displayCurrency = selectedPlan?.currency ?? b.currency;
              const isBusy = busyBatchId === b.id || verifyingPayment;
              return (
                <tr key={b.id}>
                  <td className="px-4 py-3">
                    <div className="font-medium text-stone-900 dark:text-stone-100">
                      {batchTitle(b)}
                    </div>
                    <div className="text-xs text-stone-500 dark:text-slate-400">{b.code}</div>
                  </td>
                  <td className="px-4 py-3 text-stone-600 dark:text-stone-400 whitespace-nowrap">
                    {formatDate(batchStart(b))} → {formatDate(batchEnd(b))}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap font-semibold text-amber-600 dark:text-amber-400">
                    {formatPrice(displayAmount, displayCurrency)}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={
                        b.availableSeats > 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-red-600 dark:text-red-400'
                      }
                    >
                      {b.availableSeats} available
                    </span>
                    <span className="text-stone-500"> / {b.capacity}</span>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    {enrolledId ? (
                      <Link
                        href={
                          enrolledId !== 'active'
                            ? `/my/curriculum?enrollmentId=${encodeURIComponent(enrolledId)}`
                            : '/my/curriculum'
                        }
                        className="inline-flex h-8 items-center rounded-lg bg-emerald-500/15 border border-emerald-500/35 px-3.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/25 transition-colors"
                      >
                        ✓ Go to Classroom →
                      </Link>
                    ) : (
                      <button
                        type="button"
                        disabled={b.availableSeats <= 0 || isBusy}
                        onClick={() => handleEnroll(b)}
                        className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 font-semibold text-xs disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      >
                        {verifyingPayment
                          ? 'Verifying payment…'
                          : busyBatchId === b.id
                            ? 'Opening Razorpay…'
                            : b.availableSeats > 0
                              ? `Pay ${formatPrice(displayAmount, displayCurrency)} with Razorpay →`
                              : 'Full'}
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
