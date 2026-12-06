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
  if (state === 'submitted') return 'Verification Pending';
  if (state === 'paid') return 'Paid & Active';
  return state;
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
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Manual UTR submission form state
  const [paymentMethod, setPaymentMethod] = useState<'upi' | 'qr' | 'bank_transfer'>('qr');
  const [utrNumber, setUtrNumber] = useState('');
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

        if (typeof window !== 'undefined') {
          const params = new URLSearchParams(window.location.search);
          const targetOrder = params.get('manualOrder') ?? params.get('sandboxOrder');
          if (targetOrder) {
            params.delete('manualOrder');
            params.delete('sandboxOrder');
            params.delete('ref');
            const nextQuery = params.toString();
            window.history.replaceState(
              {},
              '',
              `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ''}`,
            );
            const matchedOrder = loadedOrders.find((o) => o.id === targetOrder);
            prefillFormFromOrder(matchedOrder);
            const seq = ++checkoutReqSeq.current;
            api
              .checkoutOrder(targetOrder)
              .then((session) => {
                if (active && seq === checkoutReqSeq.current) {
                  setActiveOrderId(targetOrder);
                  setCheckoutInfo(session);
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

    setError('');
    setSuccessMsg('');
    setSubmittingProof(true);
    try {
      const { order } = await api.submitOrderProof(activeOrderId, {
        paymentMethod,
        utrNumber: cleanUtr,
        payerName: payerName.trim() || null,
        proofUrl: proofUrl.trim() || null,
        studentNote: studentNote.trim() || null,
      });
      setSuccessMsg(
        `UTR ${order.utrNumber ?? cleanUtr} submitted! Your seat is reserved and cohort access will activate automatically once verified.`,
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

  const handleSandboxComplete = async (orderId: string) => {
    setError('');
    setBusyOrderId(orderId);
    try {
      await api.sandboxCompleteOrder(orderId);
      setCheckoutInfo(null);
      setActiveOrderId(null);
      setSuccessMsg('Sandbox payment completed! Your enrollment is now active.');
      await loadAll().catch(() => {});
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not complete sandbox payment.');
    } finally {
      setBusyOrderId(null);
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

  return (
    <main className="mx-auto w-full max-w-4xl px-4 sm:px-6 py-10">
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold tracking-tight text-stone-900 dark:text-stone-50">
            Orders &amp; billing
          </h1>
          <p className="mt-2 text-[15px] text-stone-600 dark:text-stone-400">
            Pay via UPI QR, UPI ID, or bank transfer and submit your 12-digit UTR to activate access.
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
          className="mt-6 p-3.5 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-sm text-emerald-800 dark:text-emerald-200 flex flex-wrap items-center justify-between gap-3"
          role="status"
        >
          <span>{successMsg}</span>
          <Link
            href="/my/curriculum"
            className="shrink-0 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-semibold"
          >
            Go to Classroom →
          </Link>
        </div>
      )}

      {checkoutInfo && (
        <section
          className="mt-6 card-calm rounded-2xl p-6 border-l-4 border-l-amber-500 space-y-6"
          aria-label="Active checkout session"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-amber-600 dark:text-amber-400">
                Complete Your Cohort Payment · Ref {checkoutInfo.providerOrderId}
              </p>
              <p className="mt-1 text-xl font-bold text-stone-900 dark:text-stone-100">
                Amount to Pay: {formatPrice(checkoutInfo.amountMinor, checkoutInfo.currency)}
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

          {checkoutInfo.provider === 'sandbox' && activeOrderId ? (
            <div>
              <button
                type="button"
                onClick={() => handleSandboxComplete(activeOrderId)}
                disabled={busyOrderId === activeOrderId}
                className="inline-flex h-10 items-center rounded-xl bg-amber-500 hover:bg-amber-400 px-5 text-xs font-semibold text-stone-950 transition-colors disabled:opacity-50"
              >
                {busyOrderId === activeOrderId ? 'Completing payment…' : 'Complete Sandbox Payment ✓'}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
              {/* Step 1: QR, UPI ID & Bank Transfer Details */}
              <div className="md:col-span-5 space-y-4">
                <div className="rounded-2xl border border-stone-200 dark:border-white/10 bg-stone-50/70 dark:bg-[#0B0F15] p-4 text-center">
                  <p className="text-xs font-semibold uppercase tracking-wide text-stone-500 dark:text-stone-400 mb-3">
                    Step 1 · Scan QR or Pay via UPI / Bank
                  </p>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={manual?.upiQrImageUrl || '/api/v1/payments/qr-image'}
                    alt="UPI Payment QR Code"
                    className="mx-auto w-52 h-52 rounded-xl border border-stone-200 dark:border-white/15 object-contain bg-black p-1"
                  />
                  <p className="mt-2.5 text-xs text-stone-500 dark:text-stone-400">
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

                {manual?.upiId && (
                  <div className="rounded-xl border border-stone-200 dark:border-white/10 bg-white dark:bg-[#0F1319] p-3.5 text-xs space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-stone-500 dark:text-stone-400 font-medium">UPI ID</span>
                      <button
                        type="button"
                        onClick={() => copyText('upi', manual.upiId)}
                        className="text-amber-600 dark:text-amber-400 font-semibold hover:underline"
                      >
                        {copiedField === 'upi' ? 'Copied ✓' : 'Copy UPI ID'}
                      </button>
                    </div>
                    <p className="font-mono font-semibold text-sm text-stone-900 dark:text-stone-100 break-all">
                      {manual.upiId}
                    </p>
                    {manual.upiPayeeName && (
                      <p className="text-stone-500 dark:text-stone-400">
                        Account Name: <strong className="text-stone-800 dark:text-stone-200">{manual.upiPayeeName}</strong>
                      </p>
                    )}
                  </div>
                )}

                {manual?.bankAccount && (
                  <div className="rounded-xl border border-stone-200 dark:border-white/10 bg-white dark:bg-[#0F1319] p-3.5 text-xs space-y-2">
                    <p className="font-semibold uppercase tracking-wide text-stone-500 dark:text-stone-400">
                      Direct Bank Transfer (IMPS / NEFT)
                    </p>
                    {manual.bankAccount.bankName && (
                      <div className="flex justify-between gap-2">
                        <span className="text-stone-500">Bank</span>
                        <span className="font-medium text-stone-900 dark:text-stone-100">
                          {manual.bankAccount.bankName}
                        </span>
                      </div>
                    )}
                    {manual.bankAccount.accountName && (
                      <div className="flex justify-between gap-2">
                        <span className="text-stone-500">Holder Name</span>
                        <span className="font-medium text-stone-900 dark:text-stone-100">
                          {manual.bankAccount.accountName}
                        </span>
                      </div>
                    )}
                    {manual.bankAccount.accountNumber && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-stone-500">Account No.</span>
                        <span className="font-mono font-semibold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                          {manual.bankAccount.accountNumber}
                          <button
                            type="button"
                            onClick={() => copyText('acct', manual.bankAccount?.accountNumber)}
                            className="text-amber-600 dark:text-amber-400 font-sans hover:underline"
                          >
                            {copiedField === 'acct' ? '✓' : 'Copy'}
                          </button>
                        </span>
                      </div>
                    )}
                    {manual.bankAccount.ifsc && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-stone-500">IFSC Code</span>
                        <span className="font-mono font-semibold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                          {manual.bankAccount.ifsc}
                          <button
                            type="button"
                            onClick={() => copyText('ifsc', manual.bankAccount?.ifsc)}
                            className="text-amber-600 dark:text-amber-400 font-sans hover:underline"
                          >
                            {copiedField === 'ifsc' ? '✓' : 'Copy'}
                          </button>
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Step 2: Submit 12-Digit UTR / Reference Form */}
              <form onSubmit={handleSubmitProof} className="md:col-span-7 space-y-4">
                <div className="rounded-2xl border border-stone-200 dark:border-white/10 bg-white dark:bg-[#0F1319] p-5 space-y-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-amber-600 dark:text-amber-400">
                      Step 2 · Submit Your Payment UTR / Reference Number
                    </p>
                    <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                      {manual?.instructions ??
                        'After completing payment via QR, UPI ID, or bank transfer, enter your 12-digit UTR / transaction reference number below.'}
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
                      value={paymentMethod}
                      onChange={(e) =>
                        setPaymentMethod(e.target.value as 'upi' | 'qr' | 'bank_transfer')
                      }
                      className="w-full h-10 px-3 rounded-xl border border-stone-300 dark:border-white/15 bg-white dark:bg-[#090C10] text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                    >
                      <option value="qr">UPI QR Code Scan (PhonePe / GPay / Paytm)</option>
                      <option value="upi">UPI ID Transfer (7075978078-2@ybl)</option>
                      <option value="bank_transfer">Bank Transfer (IMPS / NEFT)</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="utr-input"
                      className="block text-xs font-semibold text-stone-700 dark:text-stone-200 mb-1"
                    >
                      12-Digit UTR / Bank Reference Number <span className="text-red-500">*</span>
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
                      className="w-full h-10 px-3 rounded-xl border border-stone-300 dark:border-white/15 bg-white dark:bg-[#090C10] font-mono text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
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
                    {submittingProof ? 'Submitting UTR…' : 'Submit UTR & Reserve My Seat →'}
                  </button>
                </div>
              </form>
            </div>
          )}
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
                hint="Select a batch on any course page to create an enrollment order."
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
                              Note: {o.reviewNote}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap font-medium">
                          {formatPrice(o.amountMinor, o.currency)}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-block text-xs font-semibold uppercase tracking-wide px-2.5 py-0.5 rounded-full ${stateBadgeClass(o.state)}`}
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
                                  : 'Pay / Submit UTR'}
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
                Invoices are generated automatically as soon as your payment UTR is verified.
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
