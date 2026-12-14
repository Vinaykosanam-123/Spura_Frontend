'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, type ApiError } from '@/lib/api';
import type { Batch, Enrollment, PaymentOrder, PricingPlan } from '@/lib/types';
import { batchEnd, batchStart, batchTitle } from '@/lib/types';
import { formatDate, formatPrice } from '@/lib/format';

export default function BatchTable({
  batches,
  pricingPlans = [],
}: {
  batches: Batch[];
  pricingPlans?: PricingPlan[];
}) {
  const router = useRouter();
  const [selectedPlanId, setSelectedPlanId] = useState<string>(
    pricingPlans.find((p) => p.active)?.id ?? '',
  );
  const [busyBatchId, setBusyBatchId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [createdOrderId, setCreatedOrderId] = useState<string | null>(null);
  const [enrolledBatchIds, setEnrolledBatchIds] = useState<Record<string, string>>({});
  const [ordersByBatchId, setOrdersByBatchId] = useState<Record<string, PaymentOrder>>({});
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const autoEnrollHandled = useRef(false);
  const batchesRef = useRef(batches);
  const plansRef = useRef(pricingPlans);
  useEffect(() => {
    batchesRef.current = batches;
    plansRef.current = pricingPlans;
  }, [batches, pricingPlans]);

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

        // Resume checkout automatically after signup/login (?autoEnroll=<batchId>).
        if (!autoEnrollHandled.current && typeof window !== 'undefined') {
          const params = new URLSearchParams(window.location.search);
          const target = params.get('autoEnroll');
          if (target) {
            autoEnrollHandled.current = true;
            const targetBatch = batchesRef.current.find((x) => x.id === target);
            if (targetBatch && targetBatch.availableSeats > 0) {
              if (enrolledMap[targetBatch.id]) {
                router.push('/my/curriculum');
                return;
              }
              const existingOrder = ordMap[targetBatch.id];
              if (
                existingOrder &&
                (existingOrder.state === 'pending' ||
                  existingOrder.state === 'submitted' ||
                  existingOrder.state === 'failed')
              ) {
                router.push(
                  existingOrder.state === 'submitted'
                    ? '/my/orders'
                    : `/my/orders?manualOrder=${encodeURIComponent(existingOrder.id)}`,
                );
                return;
              }
              setBusyBatchId(targetBatch.id);
              try {
                const defaultPlan = plansRef.current.find(
                  (p) => p.active && (p.batchId === null || p.batchId === targetBatch.id),
                );
                const { order } = await api.createOrder({
                  batchId: targetBatch.id,
                  ...(defaultPlan ? { planId: defaultPlan.id } : {}),
                });
                params.delete('autoEnroll');
                const q = params.toString();
                window.history.replaceState({}, '', `${window.location.pathname}${q ? `?${q}` : ''}`);
                if (active) {
                  setCreatedOrderId(order.id);
                  setStatusMsg(
                    `Order ${order.providerOrderId} created (${formatPrice(order.amountMinor, order.currency)}). Opening QR / UPI / Bank payment screen…`,
                  );
                }
                router.push(`/my/orders?manualOrder=${encodeURIComponent(order.id)}`);
              } catch (e: unknown) {
                if (!active) return;
                const err = e as ApiError;
                setErrorMsg(err?.message ?? 'Could not initiate enrollment order.');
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
  }, [router]);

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
      const back =
        typeof window !== 'undefined'
          ? `${window.location.pathname}?autoEnroll=${encodeURIComponent(b.id)}`
          : `/courses?autoEnroll=${encodeURIComponent(b.id)}`;
      router.push(`/register?next=${encodeURIComponent(back)}`);
      return;
    }

    if (enrolledBatchIds[b.id]) {
      router.push('/my/curriculum');
      return;
    }

    const existingOrder = ordersByBatchId[b.id];
    if (
      existingOrder &&
      (existingOrder.state === 'pending' ||
        existingOrder.state === 'submitted' ||
        existingOrder.state === 'failed')
    ) {
      router.push(
        existingOrder.state === 'submitted'
          ? '/my/orders'
          : `/my/orders?manualOrder=${encodeURIComponent(existingOrder.id)}`,
      );
      return;
    }

    setBusyBatchId(b.id);
    try {
      const applicablePlan = pricingPlans.find(
        (p) =>
          p.id === selectedPlanId &&
          p.active &&
          (p.batchId === null || p.batchId === b.id),
      );
      const { order } = await api.createOrder({
        batchId: b.id,
        ...(applicablePlan ? { planId: applicablePlan.id } : {}),
      });
      setCreatedOrderId(order.id);
      setStatusMsg(
        `Order ${order.providerOrderId} created (${formatPrice(order.amountMinor, order.currency)}). Opening QR / UPI / Bank payment screen…`,
      );
      router.push(`/my/orders?manualOrder=${encodeURIComponent(order.id)}`);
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
      setErrorMsg(err?.message ?? 'Could not initiate enrollment order.');
    } finally {
      setBusyBatchId(null);
    }
  };

  return (
    <div className="space-y-4">
      {pricingPlans.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 p-4 rounded-xl border border-stone-200 dark:border-white/10 bg-stone-50/70 dark:bg-[#0F1319]">
          <span className="text-xs font-semibold uppercase tracking-wide text-stone-500 dark:text-stone-400">
            Pricing plan:
          </span>
          <select
            value={selectedPlanId}
            onChange={(e) => setSelectedPlanId(e.target.value)}
            aria-label="Select pricing plan"
            className="px-3 py-1.5 rounded-lg border border-stone-300 dark:border-white/10 bg-white dark:bg-[#090C10] text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
          >
            <option value="">Standard batch tuition</option>
            {pricingPlans
              .filter((p) => p.active)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {formatPrice(p.amountMinor, p.currency)} · {p.accessMonthsDefault} months access
                </option>
              ))}
          </select>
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
          {createdOrderId && (
            <Link
              href={`/my/orders?manualOrder=${encodeURIComponent(createdOrderId)}`}
              className="shrink-0 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-semibold"
            >
              Open payment details →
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
              <th className="px-4 py-3 font-medium">Price</th>
              <th className="px-4 py-3 font-medium">Seats</th>
              <th className="px-4 py-3 font-medium text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-200 dark:divide-white/10 bg-white dark:bg-[#0F1319]">
            {batches.map((b) => {
              const enrolledId = enrolledBatchIds[b.id];
              const existingOrder = ordersByBatchId[b.id];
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
                  <td className="px-4 py-3 whitespace-nowrap font-medium text-amber-600 dark:text-amber-400">
                    {formatPrice(b.tuitionAmountMinor, b.currency)}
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
                    ) : existingOrder?.state === 'submitted' ? (
                      <Link
                        href="/my/orders"
                        className="inline-flex h-8 items-center rounded-lg bg-amber-500/15 border border-amber-500/35 px-3.5 text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-500/25 transition-colors"
                      >
                        ⏳ UTR Pending Review →
                      </Link>
                    ) : (
                      <button
                        type="button"
                        disabled={b.availableSeats <= 0 || busyBatchId === b.id}
                        onClick={() => handleEnroll(b)}
                        className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 font-semibold text-xs disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      >
                        {busyBatchId === b.id
                          ? 'Creating order…'
                          : existingOrder?.state === 'pending'
                            ? 'Pay Now (QR / UPI / Bank) →'
                            : existingOrder?.state === 'failed'
                              ? 'Resubmit UTR →'
                              : b.availableSeats > 0
                                ? 'Enroll via UPI / Bank →'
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
