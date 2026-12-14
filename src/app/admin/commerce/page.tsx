'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import type {
  Invoice,
  ManualPaymentConfig,
  NotificationItem,
  PaymentOrder,
  Refund,
} from '@/lib/types';
import { formatDateTime, formatPrice } from '@/lib/format';
import Guard from '@/components/Guard';
import { AdminForm, Field, apiErr, inputCls } from '@/components/AdminForm';

type AdminOrder = PaymentOrder & {
  userId: string;
  userEmail: string;
  userFullName?: string;
  userPhone?: string | null;
  batchCode?: string | null;
  batchName?: string | null;
};

export default function AdminCommercePage() {
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [refunds, setRefunds] = useState<Refund[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [filterState, setFilterState] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [actionOrderId, setActionOrderId] = useState<string | null>(null);
  const [verifiedAmountsInr, setVerifiedAmountsInr] = useState<Record<string, string>>({});
  const [editingAmountOrderId, setEditingAmountOrderId] = useState<string | null>(null);
  const [editAmountInr, setEditAmountInr] = useState<string>('');
  const [rejectingOrderId, setRejectingOrderId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState<string>(
    'UTR number not found in bank statement — please verify your 12-digit UTR and resubmit.',
  );

  // Payment settings form
  const [upiId, setUpiId] = useState('');
  const [upiPayeeName, setUpiPayeeName] = useState('');
  const [upiQrImageUrl, setUpiQrImageUrl] = useState('');
  const [bankAccountName, setBankAccountName] = useState('');
  const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [bankIfsc, setBankIfsc] = useState('');
  const [bankName, setBankName] = useState('');
  const [paymentInstructions, setPaymentInstructions] = useState('');
  const [settingsBusy, setSettingsBusy] = useState(false);
  const [settingsOk, setSettingsOk] = useState('');
  const [settingsErr, setSettingsErr] = useState('');

  // Refund form
  const [orderId, setOrderId] = useState('');
  const [reason, setReason] = useState('Manual UPI / bank transfer refund');
  const [amountMinor, setAmountMinor] = useState('');
  const [revokeEnrollment, setRevokeEnrollment] = useState('true');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');

  const applySettingsState = (cfg: ManualPaymentConfig) => {
    setUpiId(cfg.upiId ?? '');
    setUpiPayeeName(cfg.upiPayeeName ?? '');
    setUpiQrImageUrl(cfg.upiQrImageUrl ?? '');
    setBankAccountName(cfg.bankAccountName ?? '');
    setBankAccountNumber(cfg.bankAccountNumber ?? '');
    setBankIfsc(cfg.bankIfsc ?? '');
    setBankName(cfg.bankName ?? '');
    setPaymentInstructions(cfg.paymentInstructions ?? '');
  };

  const queryCommerceApis = useCallback(
    () =>
      Promise.allSettled([
        api.adminOrders({
          ...(filterState ? { state: filterState } : {}),
          ...(searchQuery.trim() ? { q: searchQuery.trim() } : {}),
        }),
        api.adminInvoices(),
        api.adminRefunds(),
        api.adminNotifications({ limit: 20 }),
        api.adminPaymentSettings(),
      ]),
    [filterState, searchQuery],
  );

  const applyCommerceResults = useCallback(
    (
      results: Awaited<ReturnType<typeof queryCommerceApis>>,
    ) => {
      const [ordRes, invRes, refRes, notifRes, setRes] = results;
      if (ordRes.status === 'fulfilled') {
        const list = ordRes.value.orders ?? [];
        setOrders(list);
        setVerifiedAmountsInr((prev) => {
          const next = { ...prev };
          for (const o of list) {
            if (next[o.id] === undefined) {
              const defaultMinor = o.reportedAmountMinor ?? o.amountMinor;
              next[o.id] = String(defaultMinor / 100);
            }
          }
          return next;
        });
      }
      if (invRes.status === 'fulfilled') setInvoices(invRes.value.invoices ?? []);
      if (refRes.status === 'fulfilled') setRefunds(refRes.value.refunds ?? []);
      if (notifRes.status === 'fulfilled') setNotifications(notifRes.value.notifications ?? []);
      if (setRes.status === 'fulfilled') applySettingsState(setRes.value.settings.effective);
    },
    [],
  );

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const results = await queryCommerceApis();
      applyCommerceResults(results);
    } finally {
      setLoading(false);
    }
  }, [queryCommerceApis, applyCommerceResults]);

  useEffect(() => {
    let active = true;
    queryCommerceApis()
      .then((results) => {
        if (active) applyCommerceResults(results);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [queryCommerceApis, applyCommerceResults]);

  const handleApprove = async (ord: AdminOrder) => {
    setError('');
    setOk('');
    const rawInr = (
      verifiedAmountsInr[ord.id] ?? String((ord.reportedAmountMinor ?? ord.amountMinor) / 100)
    ).trim();
    const parsedInr = Number(rawInr);
    if (!Number.isFinite(parsedInr) || parsedInr <= 0) {
      setError('Enter the exact positive ₹ amount verified in your bank before approving.');
      return;
    }
    const verifiedAmountMinor = Math.round(parsedInr * 100);

    setActionOrderId(ord.id);
    try {
      const res = await api.approveAdminOrder(ord.id, { verifiedAmountMinor });
      setOk(
        `Order ${ord.providerOrderId} (${ord.userEmail}) verified for ₹${parsedInr.toFixed(2)} & activated! Invoice ${res.invoice.invoiceNumber} issued.`,
      );
      await load();
    } catch (err: unknown) {
      setError(apiErr(err));
    } finally {
      setActionOrderId(null);
    }
  };

  const handleSaveAdjustedAmount = async (ord: AdminOrder) => {
    const parsedInr = Number(editAmountInr.trim());
    if (!Number.isFinite(parsedInr) || parsedInr <= 0) {
      setError('Enter a valid positive ₹ amount.');
      return;
    }
    setError('');
    setOk('');
    setActionOrderId(ord.id);
    try {
      await api.adjustAdminOrderAmount(ord.id, {
        amountMinor: Math.round(parsedInr * 100),
        reason: `Admin verified actual bank receipt ₹${parsedInr.toFixed(2)}`,
      });
      setOk(
        `Updated order ${ord.providerOrderId} & invoice amount to ₹${parsedInr.toFixed(2)}. Overview revenue is now synchronized!`,
      );
      setEditingAmountOrderId(null);
      await load();
    } catch (err: unknown) {
      setError(apiErr(err));
    } finally {
      setActionOrderId(null);
    }
  };

  const handleReject = async (targetOrderId: string) => {
    if (!rejectReason.trim() || rejectReason.trim().length < 3) {
      setError('Please provide a rejection reason (at least 3 characters).');
      return;
    }
    setError('');
    setOk('');
    setActionOrderId(targetOrderId);
    try {
      await api.rejectAdminOrder(targetOrderId, rejectReason.trim());
      setOk('Order marked as failed and student notified with rejection reason.');
      setRejectingOrderId(null);
      await load();
    } catch (err: unknown) {
      setError(apiErr(err));
    } finally {
      setActionOrderId(null);
    }
  };

  const savePaymentSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsErr('');
    setSettingsOk('');
    setSettingsBusy(true);
    try {
      const { settings } = await api.updateAdminPaymentSettings({
        upiId: upiId.trim() || null,
        upiPayeeName: upiPayeeName.trim() || null,
        upiQrImageUrl: upiQrImageUrl.trim() || null,
        bankAccountName: bankAccountName.trim() || null,
        bankAccountNumber: bankAccountNumber.trim() || null,
        bankIfsc: bankIfsc.trim() || null,
        bankName: bankName.trim() || null,
        paymentInstructions: paymentInstructions.trim() || null,
      });
      applySettingsState(settings.effective);
      setSettingsOk('QR, UPI ID & Bank settings saved!');
    } catch (err: unknown) {
      setSettingsErr(apiErr(err));
    } finally {
      setSettingsBusy(false);
    }
  };

  const initiateRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setOk('');
    const cleanOrderId = orderId.trim();
    const cleanReason = reason.trim();
    if (!cleanOrderId || !cleanReason) {
      setError('Order ID and refund reason are required.');
      return;
    }
    const payload: { reason: string; amountMinor?: number; revokeEnrollment?: boolean } = {
      reason: cleanReason,
      revokeEnrollment: revokeEnrollment === 'true',
    };
    if (amountMinor.trim()) {
      const parsed = Number(amountMinor.trim());
      if (!Number.isInteger(parsed) || parsed <= 0) {
        setError('Partial refund amount must be a positive integer in minor units.');
        return;
      }
      payload.amountMinor = parsed;
    }
    setBusy(true);
    try {
      const { refund } = await api.createRefund(encodeURIComponent(cleanOrderId), payload);
      setOk(`Refund recorded: ${refund.id} (${refund.status})`);
      setOrderId('');
      setAmountMinor('');
      await load();
    } catch (err: unknown) {
      setError(apiErr(err));
    } finally {
      setBusy(false);
    }
  };

  const submittedCount = orders.filter((o) => o.state === 'submitted').length;

  return (
    <Guard requireAdmin allowInstructor={false}>
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        <div>
          <Link href="/admin" className="text-sm text-stone-500 hover:text-stone-900 dark:hover:text-white">
            ← Admin Console
          </Link>
          <h1 className="mt-2 text-3xl font-bold text-stone-900 dark:text-stone-100">
            UTR Verification, QR/Bank Settings &amp; Commerce
          </h1>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            Verify student 12-digit UTR submissions to activate enrollments, manage your QR/UPI/Canara Bank details, and track invoices.
          </p>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-sm text-red-700 dark:text-red-300">
            {error}
          </div>
        )}
        {ok && (
          <div className="p-3.5 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-sm text-emerald-800 dark:text-emerald-200">
            {ok}
          </div>
        )}

        {/* 1. Student Orders & UTR Verification Queue */}
        <section className="card-calm rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-stone-900 dark:text-stone-100">
                Student Orders &amp; UTR Verification ({orders.length})
              </h2>
              {submittedCount > 0 && (
                <p className="text-xs font-semibold text-amber-600 dark:text-amber-400 mt-0.5">
                  {submittedCount} student payment{submittedCount === 1 ? '' : 's'} waiting for UTR verification
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search UTR, email, name, order…"
                className="h-9 px-3 rounded-xl border border-stone-300 dark:border-white/15 bg-white dark:bg-[#090C10] text-xs text-stone-900 dark:text-stone-100"
              />
              <select
                value={filterState}
                onChange={(e) => setFilterState(e.target.value)}
                aria-label="Filter orders by state"
                className="h-9 px-3 rounded-xl border border-stone-300 dark:border-white/15 bg-white dark:bg-[#090C10] text-xs text-stone-900 dark:text-stone-100"
              >
                <option value="">All states</option>
                <option value="submitted">Submitted (Needs Review)</option>
                <option value="pending">Pending (No UTR yet)</option>
                <option value="paid">Paid &amp; Verified</option>
                <option value="failed">Failed / Rejected</option>
                <option value="refunded">Refunded</option>
              </select>
            </div>
          </div>

          {loading ? (
            <p className="text-sm text-stone-500">Loading orders…</p>
          ) : orders.length === 0 ? (
            <p className="text-sm text-stone-500">No matching payment orders.</p>
          ) : (
            <ul className="space-y-3 max-h-[520px] overflow-auto">
              {orders.map((ord) => (
                <li
                  key={ord.id}
                  className={`p-4 rounded-xl border text-sm space-y-2 ${
                    ord.state === 'submitted'
                      ? 'border-amber-500/40 bg-amber-500/5'
                      : 'border-stone-200 dark:border-white/10'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <p className="font-semibold text-stone-900 dark:text-stone-100">
                        {ord.providerOrderId} · {formatPrice(ord.amountMinor, ord.currency)} ·{' '}
                        <span className="text-amber-600 dark:text-amber-400">
                          {ord.userFullName ? `${ord.userFullName} (${ord.userEmail})` : ord.userEmail}
                        </span>
                      </p>
                      <p className="text-xs text-stone-500">
                        Batch: <strong>{ord.batchCode ?? ord.batchName ?? ord.batchId}</strong> · Order ID:{' '}
                        <button
                          type="button"
                          onClick={() => setOrderId(ord.id)}
                          className="font-mono underline hover:text-amber-500"
                        >
                          {ord.id}
                        </button>{' '}
                        · Created {formatDateTime(ord.createdAt)}
                      </p>

                      {ord.utrNumber && (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-mono bg-stone-100 dark:bg-white/5 px-2.5 py-1 rounded-lg inline-block text-stone-900 dark:text-stone-100">
                            UTR / Ref: <strong>{ord.utrNumber}</strong>
                            {ord.paymentMethod ? ` (${ord.paymentMethod.toUpperCase()})` : ''}
                            {ord.payerName ? ` · Sender: ${ord.payerName}` : ''}
                          </span>
                          {ord.reportedAmountMinor != null && (
                            <span
                              className={`text-xs font-semibold px-2.5 py-1 rounded-lg ${
                                ord.reportedAmountMinor !== ord.amountMinor && ord.state !== 'paid'
                                  ? 'bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/35'
                                  : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                              }`}
                            >
                              {ord.reportedAmountMinor !== ord.amountMinor && ord.state !== 'paid'
                                ? `⚠️ Student Paid ${formatPrice(ord.reportedAmountMinor, ord.currency)} (Order Fee: ${formatPrice(ord.amountMinor, ord.currency)})`
                                : `Student Reported: ${formatPrice(ord.reportedAmountMinor, ord.currency)}`}
                            </span>
                          )}
                        </div>
                      )}

                      {ord.proofUrl && (
                        <p className="text-xs">
                          <a
                            href={ord.proofUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-amber-600 dark:text-amber-400 underline font-medium"
                          >
                            View Payment Screenshot ↗
                          </a>
                        </p>
                      )}

                      {ord.studentNote && (
                        <p className="text-xs text-stone-600 dark:text-stone-300">
                          Student Note: &ldquo;{ord.studentNote}&rdquo;
                        </p>
                      )}
                      {ord.reviewNote && (
                        <p className="text-xs text-stone-500">
                          Admin Review Note: {ord.reviewNote}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs uppercase font-semibold px-2.5 py-1 rounded-full bg-stone-100 dark:bg-white/10 text-stone-700 dark:text-stone-300">
                        {ord.state}
                      </span>

                      {ord.state !== 'paid' && ord.state !== 'refunded' ? (
                        <>
                          <label className="flex items-center gap-1.5 text-xs text-stone-500">
                            <span>Bank ₹:</span>
                            <input
                              type="number"
                              step="0.01"
                              min="1"
                              aria-label="Verified amount received in bank in INR"
                              value={
                                verifiedAmountsInr[ord.id] ??
                                String((ord.reportedAmountMinor ?? ord.amountMinor) / 100)
                              }
                              onChange={(e) =>
                                setVerifiedAmountsInr((prev) => ({
                                  ...prev,
                                  [ord.id]: e.target.value,
                                }))
                              }
                              className="w-24 h-8 px-2 rounded-lg border border-stone-300 dark:border-white/15 bg-white dark:bg-[#090C10] font-mono text-xs text-stone-900 dark:text-stone-100"
                            />
                          </label>
                          <button
                            type="button"
                            disabled={actionOrderId === ord.id}
                            onClick={() => handleApprove(ord)}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold disabled:opacity-50"
                          >
                            {actionOrderId === ord.id ? 'Approving…' : '✓ Verify & Activate'}
                          </button>
                          {ord.state !== 'failed' && (
                            <button
                              type="button"
                              disabled={actionOrderId === ord.id}
                              onClick={() =>
                                setRejectingOrderId((cur) => (cur === ord.id ? null : ord.id))
                              }
                              className="px-3 py-1.5 rounded-lg border border-red-500/40 text-red-600 dark:text-red-400 text-xs font-semibold hover:bg-red-500/10"
                            >
                              ✕ Reject
                            </button>
                          )}
                        </>
                      ) : ord.state === 'paid' ? (
                        <button
                          type="button"
                          onClick={() => {
                            if (editingAmountOrderId === ord.id) {
                              setEditingAmountOrderId(null);
                            } else {
                              setEditingAmountOrderId(ord.id);
                              setEditAmountInr(String(ord.amountMinor / 100));
                            }
                          }}
                          className="px-2.5 py-1 rounded-lg border border-stone-300 dark:border-white/15 text-xs font-medium text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/5"
                        >
                          Edit ₹ Amount
                        </button>
                      ) : null}
                    </div>
                  </div>

                  {editingAmountOrderId === ord.id && (
                    <div className="pt-2 flex flex-wrap items-center gap-2 border-t border-stone-200 dark:border-white/10">
                      <span className="text-xs text-stone-500">
                        Actual ₹ received in bank for this order:
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        min="1"
                        value={editAmountInr}
                        onChange={(e) => setEditAmountInr(e.target.value)}
                        className="w-28 h-9 px-3 rounded-lg border border-stone-300 dark:border-white/15 bg-white dark:bg-[#090C10] font-mono text-xs text-stone-900 dark:text-stone-100"
                      />
                      <button
                        type="button"
                        disabled={actionOrderId === ord.id}
                        onClick={() => handleSaveAdjustedAmount(ord)}
                        className="h-9 px-3.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-semibold"
                      >
                        Save Verified ₹
                      </button>
                    </div>
                  )}

                  {rejectingOrderId === ord.id && (
                    <div className="pt-2 flex flex-wrap items-center gap-2 border-t border-stone-200 dark:border-white/10">
                      <input
                        type="text"
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                        placeholder="Reason shown to student so they can fix UTR and resubmit"
                        className="flex-1 min-w-[240px] h-9 px-3 rounded-lg border border-stone-300 dark:border-white/15 bg-white dark:bg-[#090C10] text-xs"
                      />
                      <button
                        type="button"
                        disabled={actionOrderId === ord.id}
                        onClick={() => handleReject(ord.id)}
                        className="h-9 px-3.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold"
                      >
                        Confirm Reject
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* 2. QR / UPI ID / Bank Account Settings & Refunds */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <AdminForm
            title="QR Code, UPI ID & Bank Account Settings"
            error={settingsErr}
            ok={settingsOk}
            busy={settingsBusy}
            submitLabel="Save payment details"
            onSubmit={savePaymentSettings}
          >
            <Field label="UPI ID" htmlFor="set-upi">
              <input
                id="set-upi"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                className={inputCls}
                placeholder="7075978078-2@ybl"
              />
            </Field>
            <Field label="UPI Payee / Account Holder Name" htmlFor="set-payee">
              <input
                id="set-payee"
                value={upiPayeeName}
                onChange={(e) => setUpiPayeeName(e.target.value)}
                className={inputCls}
                placeholder="KOSANAM VINAY"
              />
            </Field>
            <Field label="QR Code Image URL (or /api/v1/payments/qr-image)" htmlFor="set-qr">
              <input
                id="set-qr"
                value={upiQrImageUrl}
                onChange={(e) => setUpiQrImageUrl(e.target.value)}
                className={inputCls}
                placeholder="/api/v1/payments/qr-image"
              />
            </Field>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Bank Name" htmlFor="set-bank">
                <input
                  id="set-bank"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  className={inputCls}
                  placeholder="Canara Bank"
                />
              </Field>
              <Field label="Account Holder Name" htmlFor="set-holder">
                <input
                  id="set-holder"
                  value={bankAccountName}
                  onChange={(e) => setBankAccountName(e.target.value)}
                  className={inputCls}
                  placeholder="KOSANAM VINAY"
                />
              </Field>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Account Number" htmlFor="set-acct">
                <input
                  id="set-acct"
                  value={bankAccountNumber}
                  onChange={(e) => setBankAccountNumber(e.target.value)}
                  className={inputCls}
                  placeholder="110320021555"
                />
              </Field>
              <Field label="IFSC Code" htmlFor="set-ifsc">
                <input
                  id="set-ifsc"
                  value={bankIfsc}
                  onChange={(e) => setBankIfsc(e.target.value)}
                  className={inputCls}
                  placeholder="CNRB0008481"
                />
              </Field>
            </div>
            <Field label="Checkout Instructions" htmlFor="set-instr">
              <input
                id="set-instr"
                value={paymentInstructions}
                onChange={(e) => setPaymentInstructions(e.target.value)}
                className={inputCls}
              />
            </Field>
          </AdminForm>

          <AdminForm
            title="Record Manual Refund"
            error={error}
            ok={ok}
            busy={busy}
            submitLabel="Record refund"
            onSubmit={initiateRefund}
          >
            <Field label="Order ID (UUID)" htmlFor="ref-order">
              <input
                id="ref-order"
                required
                value={orderId}
                onChange={(e) => setOrderId(e.target.value)}
                className={inputCls}
                placeholder="Click an order ID above or paste UUID"
              />
            </Field>
            <Field label="Reason / Refund Reference" htmlFor="ref-reason">
              <input
                id="ref-reason"
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className={inputCls}
              />
            </Field>
            <Field label="Partial amount in minor units (optional)" htmlFor="ref-amt">
              <input
                id="ref-amt"
                type="number"
                min={1}
                value={amountMinor}
                onChange={(e) => setAmountMinor(e.target.value)}
                className={inputCls}
                placeholder="Leave blank for full refund"
              />
            </Field>
            <Field label="Revoke enrollment & recording access" htmlFor="ref-revoke">
              <select
                id="ref-revoke"
                value={revokeEnrollment}
                onChange={(e) => setRevokeEnrollment(e.target.value)}
                className={inputCls}
              >
                <option value="true">Yes — cancel enrollment &amp; revoke recordings</option>
                <option value="false">No — keep enrollment active</option>
              </select>
            </Field>
          </AdminForm>
        </div>

        {/* 3. Issued Invoices & Refunds */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="card-calm rounded-2xl p-6">
            <h2 className="font-semibold text-stone-900 dark:text-stone-100 mb-3">
              Issued invoices ({invoices.length})
            </h2>
            {invoices.length === 0 ? (
              <p className="text-sm text-stone-500">No invoices issued yet.</p>
            ) : (
              <ul className="space-y-2.5 max-h-[280px] overflow-auto">
                {invoices.map((inv) => (
                  <li
                    key={inv.id}
                    className="flex flex-wrap items-center justify-between gap-3 text-sm border-b border-stone-100 dark:border-white/10 pb-2.5 last:border-0 last:pb-0"
                  >
                    <div>
                      <p className="font-semibold text-stone-900 dark:text-stone-100">
                        {inv.invoiceNumber} · {formatPrice(inv.amountMinor, inv.currency)}
                      </p>
                      <p className="text-xs text-stone-500">
                        Order:{' '}
                        <button
                          type="button"
                          onClick={() => setOrderId(inv.orderId)}
                          className="font-mono underline hover:text-amber-600 dark:hover:text-amber-400"
                        >
                          {inv.orderId}
                        </button>{' '}
                        · Issued {formatDateTime(inv.issuedAt)}
                      </p>
                    </div>
                    <span className="text-xs uppercase font-medium px-2.5 py-0.5 rounded-full bg-stone-100 dark:bg-white/10 text-stone-700 dark:text-stone-300">
                      {inv.status}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card-calm rounded-2xl p-6">
            <h2 className="font-semibold text-stone-900 dark:text-stone-100 mb-3">
              Refunds ({refunds.length})
            </h2>
            {refunds.length === 0 ? (
              <p className="text-sm text-stone-500">No refunds processed yet.</p>
            ) : (
              <ul className="space-y-2.5 max-h-[280px] overflow-auto">
                {refunds.map((r) => (
                  <li
                    key={r.id}
                    className="flex flex-wrap items-center justify-between gap-3 text-sm border-b border-stone-100 dark:border-white/10 pb-2.5 last:border-0 last:pb-0"
                  >
                    <div>
                      <p className="font-semibold text-stone-900 dark:text-stone-100">
                        {formatPrice(r.amountMinor, r.currency)} · {r.reason}
                      </p>
                      <p className="text-xs text-stone-500 font-mono">
                        Order: {r.orderId} · Refund: {r.id}
                      </p>
                    </div>
                    <span className="text-xs uppercase font-medium px-2.5 py-0.5 rounded-full bg-stone-100 dark:bg-white/10 text-stone-700 dark:text-stone-300">
                      {r.status}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <section className="card-calm rounded-2xl p-6">
          <h2 className="font-semibold text-stone-900 dark:text-stone-100 mb-3">
            Recent platform notifications ({notifications.length})
          </h2>
          {notifications.length === 0 ? (
            <p className="text-sm text-stone-500">No notifications recorded.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className="p-3.5 rounded-xl border border-stone-200 dark:border-stone-800 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-stone-900 dark:text-stone-100">
                      {n.title}
                    </span>
                    <span className="uppercase text-[10px] px-2 py-0.5 rounded bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300">
                      {n.type}
                    </span>
                  </div>
                  <p className="mt-1 text-stone-600 dark:text-stone-400">{n.body}</p>
                  <p className="mt-1 text-[11px] text-stone-400 font-mono">
                    User: {n.userId?.slice(0, 8)} · {formatDateTime(n.createdAt)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </Guard>
  );
}
