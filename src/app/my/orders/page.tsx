'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, type ApiError } from '@/lib/api';
import type { CheckoutSession, Invoice, PaymentOrder, Refund } from '@/lib/types';
import { formatDateTime, formatPrice } from '@/lib/format';
import Empty from '@/components/Empty';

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
      return 'Unpaid · Awaiting Payment';
    case 'submitted':
      return 'UTR Submitted · Pending Admin Review';
    case 'paid':
      return 'Paid & Verified ✓';
    case 'failed':
      return 'Verification Failed · Resubmit UTR';
    case 'expired':
      return 'Expired · Pay to Re-Activate';
    default:
      return state;
  }
}

export default function OrdersAndBillingPage() {
  const router = useRouter();
  const [orders, setOrders] = useState<PaymentOrder[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [refunds, setRefunds] = useState<Refund[]>([]);
  const [loading, setLoading] = useState(true);
  const [checkoutInfo, setCheckoutInfo] = useState<CheckoutSession | null>(null);
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Manual UTR submission form state
  const [paymentMethod, setPaymentMethod] = useState<'upi' | 'qr' | 'bank_transfer'>('qr');
  const [utrNumber, setUtrNumber] = useState('');
  const [paidAmountInr, setPaidAmountInr] = useState('');
  const [payerName, setPayerName] = useState('');
  const [proofUrl, setProofUrl] = useState('');
  const [studentNote, setStudentNote] = useState('');
  const [submittingProof, setSubmittingProof] = useState(false);

  const checkoutReqSeq = useRef(0);
  const invoiceReqSeq = useRef(0);

  const copyText = (label: string, text: string | null | undefined) => {
    if (!text || typeof navigator === 'undefined' || !navigator.clipboard) return;
    navigator.clipboard.writeText(text).then(() => {
      setCopiedField(label);
      setTimeout(() => {
        setCopiedField((cur) => (cur === label ? null : cur));
      }, 1800);
    });
  };

  const loadAll = () =>
    Promise.all([
      api.myOrders(),
      api.myInvoices().catch(() => ({ invoices: [] as Invoice[] })),
      api.myRefunds().catch(() => ({ refunds: [] as Refund[] })),
    ]).then(([ordRes, invRes, refRes]) => {
      setOrders(ordRes.orders ?? []);
      setInvoices(invRes.invoices ?? []);
      setRefunds(refRes.refunds ?? []);
      return ordRes.orders ?? [];
    });

  const prefillFormFromOrder = (ord: PaymentOrder | undefined) => {
    if (!ord) return;
    if (
      ord.paymentMethod === 'upi' ||
      ord.paymentMethod === 'qr' ||
      ord.paymentMethod === 'bank_transfer'
    ) {
      setPaymentMethod(ord.paymentMethod);
    }
    setUtrNumber(ord.utrNumber ?? '');
    const initialMinor = ord.reportedAmountMinor ?? ord.amountMinor;
    setPaidAmountInr(initialMinor > 0 ? String(initialMinor / 100) : '');
    setPayerName(ord.payerName ?? '');
    setProofUrl(ord.proofUrl ?? '');
    setStudentNote(ord.studentNote ?? '');
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      api.myOrders(),
      api.myInvoices().catch(() => ({ invoices: [] as Invoice[] })),
      api.myRefunds().catch(() => ({ refunds: [] as Refund[] })),
    ])
      .then(([ordRes, invRes, refRes]) => {
        if (!active) return;
        const loadedOrders = ordRes.orders ?? [];
        setOrders(loadedOrders);
        setInvoices(invRes.invoices ?? []);
        setRefunds(refRes.refunds ?? []);

        let targetOrderId: string | null = null;
        if (typeof window !== 'undefined') {
          const params = new URLSearchParams(window.location.search);
          targetOrderId = params.get('manualOrder') ?? params.get('sandboxOrder');
          if (targetOrderId) {
            params.delete('manualOrder');
            params.delete('sandboxOrder');
            params.delete('ref');
            const nextQuery = params.toString();
            window.history.replaceState(
              {},
              '',
              `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ''}`,
            );
          }
        }

        // Auto-open QR / UPI / Bank + UTR instructions if the student has an unpaid order
        if (!targetOrderId) {
          const unpaidOrder = loadedOrders.find(
            (o) => o.state === 'pending' || o.state === 'failed',
          );
          if (unpaidOrder) {
            targetOrderId = unpaidOrder.id;
          }
        }

        if (targetOrderId) {
          const chosenId = targetOrderId;
          const matchedOrder = loadedOrders.find((o) => o.id === chosenId);
          prefillFormFromOrder(matchedOrder);
          const seq = ++checkoutReqSeq.current;
          api
            .checkoutOrder(chosenId)
            .then((session) => {
              if (active && seq === checkoutReqSeq.current) {
                setActiveOrderId(chosenId);
                setCheckoutInfo(session);
                if (!matchedOrder?.reportedAmountMinor && session.amountMinor > 0) {
                  setPaidAmountInr(String(session.amountMinor / 100));
                }
              }
            })
            .catch((err: unknown) => {
              if (active && seq === checkoutReqSeq.current) {
                setError(
                  err instanceof Error ? err.message : 'Could not load payment instructions.',
                );
              }
            });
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
  }, [router]);

  const handleCheckout = async (orderId: string) => {
    setError('');
    setSuccessMsg('');
    const matched = orders.find((o) => o.id === orderId);
    prefillFormFromOrder(matched);
    const seq = ++checkoutReqSeq.current;
    try {
      const session = await api.checkoutOrder(orderId);
      if (seq === checkoutReqSeq.current) {
        setActiveOrderId(orderId);
        setCheckoutInfo(session);
        if (!matched?.reportedAmountMinor && session.amountMinor > 0) {
          setPaidAmountInr(String(session.amountMinor / 100));
        }
      }
    } catch (e: unknown) {
      if (seq === checkoutReqSeq.current) {
        setError(e instanceof Error ? e.message : 'Could not load payment instructions.');
      }
    }
  };

  const handleSubmitProof = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOrderId) return;
    const cleanUtr = utrNumber.trim();
    if (cleanUtr.length < 6) {
      setError('Please enter a valid 12-digit UTR / bank reference number.');
      return;
    }

    const parsedPaidInr = Number(paidAmountInr.trim());
    if (!Number.isFinite(parsedPaidInr) || parsedPaidInr <= 0) {
      setError('Please enter the exact rupee amount you transferred.');
      return;
    }
    const paidAmountMinor = Math.round(parsedPaidInr * 100);

    setError('');
    setSuccessMsg('');
    setSubmittingProof(true);
    try {
      const { order } = await api.submitOrderProof(activeOrderId, {
        paymentMethod,
        utrNumber: cleanUtr,
        paidAmountMinor,
        payerName: payerName.trim() || null,
        proofUrl: proofUrl.trim() || null,
        studentNote: studentNote.trim() || null,
      });
      setSuccessMsg(
        `UTR ${order.utrNumber ?? cleanUtr} received! Your seat is reserved — your cohort access and tax invoice will activate automatically as soon as the admin verifies your transfer.`,
      );
      setCheckoutInfo(null);
      setActiveOrderId(null);
      await loadAll().catch(() => {});
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to submit payment UTR.');
    } finally {
      setSubmittingProof(false);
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

  const manual = checkoutInfo?.manualPayment;
  const hasPaidOrder = orders.some((o) => o.state === 'paid');
  const submittedOrder = orders.find((o) => o.state === 'submitted') ?? null;
  const utrDigits = utrNumber.replace(/\s+/g, '');
  const utrLooksStandard = /^\d{12}$/.test(utrDigits);

  const urgentMailto = (o: PaymentOrder) => {
    const subject = `Urgent UTR verification · ${o.providerOrderId}`;
    const body = [
      'Hi SPURA team,',
      '',
      'Please verify my Batch 2.0 payment:',
      `Order Ref: ${o.providerOrderId}`,
      `UTR / Reference: ${o.utrNumber ?? '-'}`,
      `Amount paid: ${formatPrice(o.reportedAmountMinor ?? o.amountMinor, o.currency)}`,
      `Submitted: ${o.submittedAt ? formatDateTime(o.submittedAt) : '-'}`,
      '',
      'Thank you!',
    ].join('\n');
    return `mailto:info@spura.io?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  return (
    <main className="mx-auto w-full max-w-4xl px-4 sm:px-6 py-10">
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold tracking-tight text-stone-900 dark:text-stone-50">
            Orders &amp; billing
          </h1>
          <p className="mt-2 text-[15px] text-stone-600 dark:text-stone-400">
            Scan the QR code, transfer via UPI ID or Canara Bank, and submit your 12-digit UTR for verification.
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
          className="mt-6 p-3.5 rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/30 text-sm text-amber-900 dark:text-amber-200 flex flex-wrap items-center justify-between gap-3"
          role="status"
        >
          <span>{successMsg}</span>
          {hasPaidOrder && (
            <Link
              href="/my/curriculum"
              className="shrink-0 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-semibold"
            >
              Go to Classroom →
            </Link>
          )}
        </div>
      )}

      {submittedOrder && !checkoutInfo && (
        <section
          className="mt-6 card-calm rounded-2xl p-6 border-l-4 border-l-emerald-500"
          aria-label="Verification progress"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                Seat reserved · Verification in progress
              </p>
              <h2 className="mt-1 text-lg font-semibold text-stone-900 dark:text-stone-50">
                We&apos;re matching your transfer with our bank statement
              </h2>
              <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">
                Usually done within 2 hours (9:00 AM – 11:00 PM IST · overnight transfers by 10:00 AM IST). Your seat
                will not expire while you wait.
              </p>
            </div>
          </div>
          <ol className="mt-5 grid gap-3 sm:grid-cols-3">
            <li className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5">
              <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300">✓ Step 1 · Order created</p>
              <p className="mt-1 text-xs font-mono text-stone-700 dark:text-stone-300 break-all">
                {submittedOrder.providerOrderId}
              </p>
            </li>
            <li className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5">
              <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300">✓ Step 2 · UTR submitted &amp; seat locked</p>
              <p className="mt-1 text-xs text-stone-700 dark:text-stone-300">
                <span className="font-mono">UTR {submittedOrder.utrNumber}</span> ·{' '}
                {formatPrice(submittedOrder.reportedAmountMinor ?? submittedOrder.amountMinor, submittedOrder.currency)}
              </p>
              {submittedOrder.submittedAt && (
                <p className="mt-0.5 text-[11px] text-stone-500">{formatDateTime(submittedOrder.submittedAt)}</p>
              )}
            </li>
            <li className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5">
              <p className="text-xs font-bold text-amber-700 dark:text-amber-300">
                <span className="inline-block h-2 w-2 mr-1.5 rounded-full bg-amber-500 animate-pulse align-middle" />
                Step 3 · Admin verification
              </p>
              <p className="mt-1 text-xs text-stone-700 dark:text-stone-300">
                Classroom, 450+ sheet &amp; invoice unlock automatically once verified.
              </p>
            </li>
          </ol>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <a
              href={urgentMailto(submittedOrder)}
              className="inline-flex h-9 items-center rounded-xl bg-amber-500 hover:bg-amber-400 px-4 text-xs font-semibold text-stone-950 transition-colors"
            >
              Need it faster? Email admin with Order &amp; UTR
            </a>
            <Link
              href="/coding?problem=two-sum&tab=diagram"
              className="inline-flex h-9 items-center rounded-xl border border-stone-300 dark:border-white/15 px-4 text-xs font-semibold text-stone-800 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-white/5 transition-colors"
            >
              Try the free compiler while you wait →
            </Link>
            <Link
              href="/visualize"
              className="inline-flex h-9 items-center rounded-xl border border-stone-300 dark:border-white/15 px-4 text-xs font-semibold text-stone-800 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-white/5 transition-colors"
            >
              Explore 11 visualizers →
            </Link>
          </div>
        </section>
      )}

      {checkoutInfo && (
        <section
          className="mt-6 card-calm rounded-2xl p-6 border-l-4 border-l-amber-500 space-y-6"
          aria-label="Active checkout session"
        >
          <div
            className="grid gap-2 sm:grid-cols-3 rounded-xl border border-emerald-500/30 bg-emerald-500/[0.08] p-3 text-xs"
            aria-label="Payment guarantees"
          >
            <p className="flex items-start gap-2 text-stone-800 dark:text-stone-200">
              <span className="text-emerald-600 dark:text-emerald-400 font-bold">🔒</span>
              <span>
                <strong>Seat locked instantly</strong> when you submit your UTR — it never expires while we verify.
              </span>
            </p>
            <p className="flex items-start gap-2 text-stone-800 dark:text-stone-200">
              <span className="text-emerald-600 dark:text-emerald-400 font-bold">⏱</span>
              <span>
                <strong>Verified within 2 hours</strong> (9 AM – 11 PM IST · overnight by 10 AM IST).
              </span>
            </p>
            <p className="flex items-start gap-2 text-stone-800 dark:text-stone-200">
              <span className="text-emerald-600 dark:text-emerald-400 font-bold">₹</span>
              <span>
                <strong>Official invoice + 7-day refund.</strong>{' '}
                <Link href="/refund-policy" className="underline underline-offset-2 hover:text-amber-600">
                  Refund policy
                </Link>
              </span>
            </p>
          </div>
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-amber-600 dark:text-amber-400">
                Direct UPI / Bank Payment · Order Ref {checkoutInfo.providerOrderId}
              </p>
              <p className="mt-1 text-xl font-bold text-stone-900 dark:text-stone-100">
                Amount Due: {formatPrice(checkoutInfo.amountMinor, checkoutInfo.currency)}
              </p>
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

          <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
            {/* Step 1: QR, UPI ID & Bank Transfer Details */}
            <div className="md:col-span-5 space-y-4">
              <div className="rounded-2xl border border-stone-200 dark:border-white/10 bg-stone-50/70 dark:bg-[#0B0F15] p-4 text-center">
                <p className="text-xs font-semibold uppercase tracking-wide text-stone-500 dark:text-stone-400 mb-3">
                  Step 1 · Scan Price-Locked QR ({formatPrice(checkoutInfo.amountMinor, checkoutInfo.currency)})
                </p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={
                    manual?.upiQrDataUrl ||
                    (activeOrderId
                      ? `/api/v1/payments/orders/${encodeURIComponent(activeOrderId)}/qr-image`
                      : manual?.upiQrImageUrl || '/api/v1/payments/qr-image')
                  }
                  alt="Dynamic Price-Locked UPI QR Code"
                  className="mx-auto w-52 h-52 rounded-xl border border-stone-200 dark:border-white/15 object-contain bg-white p-1.5"
                />
                <p className="mt-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  ✓ Amount {formatPrice(checkoutInfo.amountMinor, checkoutInfo.currency)} pre-filled automatically on scan
                </p>
                <p className="mt-1 text-[11px] text-stone-500 dark:text-stone-400">
                  Works with PhonePe, GPay, Paytm, BHIM &amp; all UPI apps
                </p>
                {manual?.upiDeepLink && (
                  <a
                    href={manual.upiDeepLink}
                    className="mt-3 inline-flex h-9 w-full items-center justify-center rounded-xl bg-amber-500 hover:bg-amber-400 px-4 text-xs font-semibold text-stone-950 transition-colors"
                  >
                    Open in UPI App ({formatPrice(checkoutInfo.amountMinor, checkoutInfo.currency)})
                  </a>
                )}
              </div>

              <div className="rounded-xl border border-stone-200 dark:border-white/10 bg-white dark:bg-[#0F1319] p-3.5 text-xs space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-stone-500 dark:text-stone-400 font-medium">UPI ID</span>
                  <button
                    type="button"
                    onClick={() => copyText('upi', manual?.upiId ?? '7075978078-2@ybl')}
                    className="text-amber-600 dark:text-amber-400 font-semibold hover:underline"
                  >
                    {copiedField === 'upi' ? 'Copied ✓' : 'Copy UPI ID'}
                  </button>
                </div>
                <p className="font-mono font-semibold text-sm text-stone-900 dark:text-stone-100 break-all">
                  {manual?.upiId ?? '7075978078-2@ybl'}
                </p>
                <p className="text-stone-500 dark:text-stone-400">
                  Account Name:{' '}
                  <strong className="text-stone-800 dark:text-stone-200">
                    {manual?.upiPayeeName ?? 'KOSANAM VINAY'}
                  </strong>
                </p>
              </div>

              <div className="rounded-xl border border-stone-200 dark:border-white/10 bg-white dark:bg-[#0F1319] p-3.5 text-xs space-y-2">
                <p className="font-semibold uppercase tracking-wide text-stone-500 dark:text-stone-400">
                  Direct Bank Transfer (IMPS / NEFT)
                </p>
                <div className="flex justify-between gap-2">
                  <span className="text-stone-500">Bank</span>
                  <span className="font-medium text-stone-900 dark:text-stone-100">
                    {manual?.bankAccount?.bankName ?? 'Canara Bank'}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-stone-500">Holder Name</span>
                  <span className="font-medium text-stone-900 dark:text-stone-100">
                    {manual?.bankAccount?.accountName ?? 'KOSANAM VINAY'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-stone-500">Account No.</span>
                  <span className="font-mono font-semibold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                    {manual?.bankAccount?.accountNumber ?? '110320021555'}
                    <button
                      type="button"
                      onClick={() =>
                        copyText('acct', manual?.bankAccount?.accountNumber ?? '110320021555')
                      }
                      className="text-amber-600 dark:text-amber-400 font-sans hover:underline"
                    >
                      {copiedField === 'acct' ? '✓' : 'Copy'}
                    </button>
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-stone-500">IFSC Code</span>
                  <span className="font-mono font-semibold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                    {manual?.bankAccount?.ifsc ?? 'CNRB0008481'}
                    <button
                      type="button"
                      onClick={() =>
                        copyText('ifsc', manual?.bankAccount?.ifsc ?? 'CNRB0008481')
                      }
                      className="text-amber-600 dark:text-amber-400 font-sans hover:underline"
                    >
                      {copiedField === 'ifsc' ? '✓' : 'Copy'}
                    </button>
                  </span>
                </div>
              </div>
            </div>

            {/* Step 2: Submit 12-Digit UTR / Reference Form */}
            <form onSubmit={handleSubmitProof} className="md:col-span-7 space-y-4">
              <div className="rounded-2xl border border-stone-200 dark:border-white/10 bg-white dark:bg-[#0F1319] p-5 space-y-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-amber-600 dark:text-amber-400">
                    Step 2 · Enter Your 12-Digit UTR / Reference Number
                  </p>
                  <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                    {manual?.instructions ??
                      'After transferring the exact fee via QR, UPI ID (7075978078-2@ybl), or Canara Bank IMPS/NEFT, enter your 12-digit UTR / transaction reference below. Your enrollment activates once verified by Admin.'}
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="pay-method"
                    className="block text-xs font-semibold text-stone-700 dark:text-stone-200 mb-1"
                  >
                    Payment Method Used
                  </label>
                  <select
                    id="pay-method"
                    title="Payment method used"
                    value={paymentMethod}
                    onChange={(e) =>
                      setPaymentMethod(e.target.value as 'upi' | 'qr' | 'bank_transfer')
                    }
                    className="w-full h-10 px-3 rounded-xl border border-stone-300 dark:border-white/15 bg-white dark:bg-[#090C10] text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  >
                    <option value="qr">UPI QR scan (PhonePe / GPay / Paytm)</option>
                    <option value="upi">UPI ID transfer</option>
                    <option value="bank_transfer">Bank transfer (IMPS / NEFT)</option>
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="utr-input"
                      className="block text-xs font-semibold text-stone-700 dark:text-stone-200 mb-1"
                    >
                      12-Digit UTR / Bank Ref <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="utr-input"
                      type="text"
                      required
                      minLength={6}
                      maxLength={64}
                      placeholder="e.g. 434118920145"
                      value={utrNumber}
                      onChange={(e) => setUtrNumber(e.target.value)}
                      inputMode="text"
                      autoComplete="off"
                      aria-describedby="utr-help"
                      className="w-full h-10 px-3 rounded-xl border border-stone-300 dark:border-white/15 bg-white dark:bg-[#090C10] font-mono text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                    <p
                      id="utr-help"
                      className={`mt-1 text-[11px] ${
                        utrDigits.length === 0
                          ? 'text-stone-500 dark:text-stone-400'
                          : utrLooksStandard
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {utrDigits.length === 0
                        ? 'Find it under “UTR / UPI Ref No.” in PhonePe, GPay, Paytm or your bank app.'
                        : utrLooksStandard
                          ? '✓ Looks like a valid 12-digit UPI / IMPS UTR'
                          : `${utrDigits.length} characters · UPI/IMPS UTRs are usually 12 digits (NEFT refs may differ)`}
                    </p>
                  </div>
                  <div>
                    <label
                      htmlFor="paid-amount-inr"
                      className="block text-xs font-semibold text-stone-700 dark:text-stone-200 mb-1"
                    >
                      Exact Amount Paid (₹) <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="paid-amount-inr"
                      type="number"
                      step="0.01"
                      min="1"
                      required
                      placeholder="2399"
                      value={paidAmountInr}
                      onChange={(e) => setPaidAmountInr(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border border-stone-300 dark:border-white/15 bg-white dark:bg-[#090C10] font-mono text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="payer-name"
                    className="block text-xs font-semibold text-stone-700 dark:text-stone-200 mb-1"
                  >
                    Sender Name / UPI ID (optional)
                  </label>
                  <input
                    id="payer-name"
                    type="text"
                    maxLength={120}
                    placeholder="Name on bank/UPI account used for payment"
                    value={payerName}
                    onChange={(e) => setPayerName(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-stone-300 dark:border-white/15 bg-white dark:bg-[#090C10] text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="proof-url"
                    className="block text-xs font-semibold text-stone-700 dark:text-stone-200 mb-1"
                  >
                    Payment Screenshot Link (Google Drive / image link, optional)
                  </label>
                  <input
                    id="proof-url"
                    type="url"
                    maxLength={1000}
                    placeholder="https://drive.google.com/..."
                    value={proofUrl}
                    onChange={(e) => setProofUrl(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-stone-300 dark:border-white/15 bg-white dark:bg-[#090C10] text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="student-note"
                    className="block text-xs font-semibold text-stone-700 dark:text-stone-200 mb-1"
                  >
                    Note (optional)
                  </label>
                  <input
                    id="student-note"
                    type="text"
                    maxLength={500}
                    placeholder="Any additional payment note"
                    value={studentNote}
                    onChange={(e) => setStudentNote(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-stone-300 dark:border-white/15 bg-white dark:bg-[#090C10] text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submittingProof}
                  className="w-full inline-flex h-11 items-center justify-center rounded-xl bg-amber-500 hover:bg-amber-400 px-5 text-sm font-bold text-stone-950 transition-colors disabled:opacity-50"
                >
                  {submittingProof ? 'Submitting UTR…' : 'Submit UTR & Lock My Seat →'}
                </button>
                <p className="text-center text-[11px] text-stone-500 dark:text-stone-400">
                  You&apos;ll get an on-screen + email confirmation instantly. Questions?{' '}
                  <a href="mailto:info@spura.io" className="underline underline-offset-2 hover:text-amber-600">
                    info@spura.io
                  </a>
                </p>
              </div>
            </form>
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
                Tax included: {formatPrice(selectedInvoice.taxAmountMinor, selectedInvoice.currency)} ·
                Status: <span className="uppercase font-medium">{selectedInvoice.status}</span> ·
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
                hint="Select Batch 2.0 on the course page to view the QR code / bank details and enroll."
                cta={{ label: 'Browse catalog', href: '/courses' }}
              />
            ) : (
              <div className="overflow-x-auto card-calm rounded-2xl">
                <table className="w-full text-sm text-left">
                  <thead className="border-b border-stone-200 dark:border-white/10 text-stone-500 dark:text-stone-400 text-xs uppercase">
                    <tr>
                      <th className="px-4 py-3">Order &amp; UTR</th>
                      <th className="px-4 py-3">Amount</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Created</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 dark:divide-white/10">
                    {orders.map((o) => (
                      <tr key={o.id}>
                        <td className="px-4 py-3">
                          <div className="font-medium text-stone-900 dark:text-stone-100">
                            {o.providerOrderId}
                          </div>
                          {o.utrNumber && (
                            <div className="text-xs font-mono text-amber-600 dark:text-amber-400">
                              UTR: {o.utrNumber}
                            </div>
                          )}
                          {o.state === 'failed' && o.reviewNote && (
                            <div className="mt-1 text-xs text-red-600 dark:text-red-400">
                              Reason: {o.reviewNote}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap font-medium">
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
                          ) : o.state !== 'refunded' ? (
                            <button
                              type="button"
                              onClick={() => handleCheckout(o.id)}
                              className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-semibold transition-colors"
                            >
                              {o.state === 'submitted'
                                ? 'View / Edit UTR'
                                : o.state === 'failed'
                                  ? 'Resubmit UTR'
                                  : 'Pay & Submit UTR'}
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
                Invoices are generated only after your payment UTR is verified by Admin.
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
