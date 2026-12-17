import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ExternalLink, Loader2, Mail, MapPin, Phone, Plus, RefreshCw, Search, UserRound } from 'lucide-react';
import {
  createSquareCustomer,
  getSquareCustomerDetail,
  invoiceStatusLabel,
  listSquareInvoices,
  pushJobToSquare,
  pushReceiptToSquare,
  refreshSquareCustomers,
  searchSquareCustomers,
  type CustomerDetail,
  type NotInSquare,
  type SquareCustomerSummary,
  type SquareInvoiceSummary,
} from '../services/squareSync';

/**
 * Customers tab: the Square customer directory, searchable by name, phone or
 * email, with each customer's jobs and receipts here and their Square
 * invoices. Invoices lists the latest Square invoices and anything closed
 * here that has not reached Square yet, with a retry.
 */

const money = (cents: number | null | undefined) =>
  cents == null ? '—' : `$${(cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const shortDate = (iso: string | null | undefined) =>
  iso ? new Date(iso.length === 10 ? `${iso}T12:00:00` : iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '';

const card = 'rounded-xl border border-white/10 bg-[#12141c]';
const btn =
  'inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-white/15 text-slate-200 text-[11px] font-bold hover:bg-white/5 disabled:opacity-50';
const input =
  'w-full bg-[#0b0c10] border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 outline-none';

function statusTone(status: string | null): string {
  const s = (status ?? '').toUpperCase();
  if (s === 'PAID') return 'text-emerald-300 bg-emerald-500/15 border-emerald-500/30';
  if (s === 'UNPAID' || s === 'SCHEDULED' || s === 'PARTIALLY_PAID' || s === 'PAYMENT_PENDING')
    return 'text-amber-300 bg-amber-500/15 border-amber-500/30';
  return 'text-slate-300 bg-white/5 border-white/15';
}

const InvoiceRow: React.FC<{ inv: SquareInvoiceSummary; showCustomer?: boolean }> = ({ inv, showCustomer }) => (
  <li className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
    <div className="min-w-0">
      <p className="text-sm font-semibold text-white truncate">
        {inv.number ? `#${inv.number}` : 'Invoice'} {inv.title ? <span className="font-normal text-slate-400">· {inv.title}</span> : null}
      </p>
      <p className="text-[11px] text-slate-500">
        {showCustomer && inv.customerName ? `${inv.customerName} · ` : ''}
        {shortDate(inv.createdAt)}
        {inv.dueDate ? ` · due ${shortDate(inv.dueDate)}` : ''}
      </p>
    </div>
    <div className="flex items-center gap-2">
      <span className="text-sm font-bold tabular-nums text-white">{money(inv.amountCents)}</span>
      <span className={`text-[10px] font-bold rounded-full border px-2 py-0.5 ${statusTone(inv.status)}`}>
        {invoiceStatusLabel(inv.status)}
      </span>
      {inv.url && (
        <a href={inv.url} target="_blank" rel="noreferrer" className="text-blue-400" aria-label="Open the invoice in Square">
          <ExternalLink className="w-4 h-4" />
        </a>
      )}
    </div>
  </li>
);

const CustomerView: React.FC<{ id: string; onBack: () => void }> = ({ id, onBack }) => {
  const [detail, setDetail] = useState<CustomerDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setDetail(null);
    setError(null);
    void getSquareCustomerDetail(id)
      .then((d) => !cancelled && setDetail(d))
      .catch((e: unknown) => !cancelled && setError(e instanceof Error ? e.message : 'Could not load the customer'));
    return () => {
      cancelled = true;
    };
  }, [id]);

  return (
    <div className="space-y-4">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1 text-xs font-semibold text-slate-400 hover:text-white">
        <ArrowLeft className="w-3.5 h-3.5" /> All customers
      </button>
      {error && <p className="text-xs text-amber-300">{error}</p>}
      {!detail && !error && (
        <p className="flex items-center gap-2 text-xs text-slate-400">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading from Square…
        </p>
      )}
      {detail && (
        <>
          <div className={`${card} p-4 space-y-2`}>
            <h2 className="text-lg font-bold text-white">{detail.customer.name}</h2>
            {detail.customer.company && detail.customer.company !== detail.customer.name && (
              <p className="text-xs text-slate-400">{detail.customer.company}</p>
            )}
            <div className="grid sm:grid-cols-2 gap-2 text-sm">
              {detail.customer.phone && (
                <a href={`tel:${detail.customer.phone}`} className="flex items-center gap-2 text-slate-200">
                  <Phone className="w-4 h-4 text-blue-400" /> {detail.customer.phone}
                </a>
              )}
              {detail.customer.email && (
                <a href={`mailto:${detail.customer.email}`} className="flex items-center gap-2 text-slate-200 break-all">
                  <Mail className="w-4 h-4 text-blue-400" /> {detail.customer.email}
                </a>
              )}
              {detail.customer.address && (
                <p className="flex items-center gap-2 text-slate-200 sm:col-span-2">
                  <MapPin className="w-4 h-4 text-blue-400" /> {detail.customer.address}
                </p>
              )}
            </div>
            {detail.customer.note && <p className="text-xs text-slate-400">Note: {detail.customer.note}</p>}
            <p className="text-[11px] text-slate-500">
              In Square since {shortDate(detail.customer.createdAt)}
            </p>
          </div>

          <section className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Square invoices · {detail.invoices.length}</h3>
            {detail.invoices.length ? (
              <ul className={`${card} divide-y divide-white/5`}>
                {detail.invoices.map((inv) => (
                  <InvoiceRow key={inv.id} inv={inv} />
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-500">No Square invoices.</p>
            )}
          </section>

          <section className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Jobs · {detail.jobs.length}</h3>
            {detail.jobs.length ? (
              <ul className={`${card} divide-y divide-white/5`}>
                {detail.jobs.map((j) => (
                  <li key={j.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">
                        {j.reference_code} · {(j.services ?? [])[0] ?? 'Service call'}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {shortDate(j.preferred_date || j.created_at)} · {j.vehicle_description || 'Vehicle not listed'}
                        {j.booking_source === 'square' ? ' · booked on Square' : ''}
                      </p>
                    </div>
                    <span className="text-[11px] font-semibold text-slate-300">
                      {j.status === 'COMPLETED' ? 'Done' : j.status === 'CANCELED' ? 'Canceled' : j.status === 'UNASSIGNED' ? 'Booked' : 'In progress'}
                      {j.total_estimate != null ? ` · $${Number(j.total_estimate).toFixed(2)}` : ''}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-500">No jobs found for this customer’s phone or email.</p>
            )}
          </section>

          {detail.receipts.length > 0 && (
            <section className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Receipts · {detail.receipts.length}</h3>
              <ul className={`${card} divide-y divide-white/5`}>
                {detail.receipts.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-2 px-3 py-2.5 text-sm">
                    <span className="text-white">
                      {r.receipt_number} <span className="text-slate-500 text-[11px]">· {shortDate(r.paid_on)} · {r.payment_method}</span>
                    </span>
                    <span className="tabular-nums text-white">{money(r.total_cents)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
};

const NewCustomer: React.FC<{ onCreated: (c: SquareCustomerSummary) => void; onCancel: () => void }> = ({ onCreated, onCancel }) => {
  const [f, setF] = useState({ name: '', phone: '', email: '', address: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await createSquareCustomer(f);
      onCreated(r.customer);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not create the customer');
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={(e) => void save(e)} className={`${card} p-4 space-y-3`}>
      <h3 className="text-sm font-bold text-white">New Square customer</h3>
      <div className="grid sm:grid-cols-2 gap-3">
        {(
          [
            ['name', 'Name', 'text'],
            ['phone', 'Phone', 'tel'],
            ['email', 'Email', 'email'],
            ['address', 'Address', 'text'],
          ] as const
        ).map(([k, label, type]) => (
          <label key={k} className="block">
            <span className="block text-[11px] font-semibold text-slate-300 mb-1">{label}</span>
            <input
              type={type}
              required={k === 'name'}
              value={f[k]}
              onChange={(e) => setF((cur) => ({ ...cur, [k]: e.target.value }))}
              className={input}
            />
          </label>
        ))}
      </div>
      {error && <p className="text-[11px] text-amber-300">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={busy} className="px-4 py-2 rounded-lg bg-blue-500 text-white text-xs font-bold disabled:opacity-60">
          {busy ? 'Saving…' : 'Add to Square'}
        </button>
        <button type="button" onClick={onCancel} className={btn}>
          Cancel
        </button>
      </div>
    </form>
  );
};

const InvoicesView: React.FC = () => {
  const [data, setData] = useState<{ invoices: SquareInvoiceSummary[]; notInSquare: NotInSquare[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState('');
  const [status, setStatus] = useState<'all' | 'unpaid' | 'paid'>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rowError, setRowError] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setError(null);
    try {
      setData(await listSquareInvoices());
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not load invoices');
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const retry = async (row: NotInSquare) => {
    setBusyId(row.id);
    try {
      if (row.kind === 'job') await pushJobToSquare(row.id);
      else await pushReceiptToSquare(row.id);
      await load();
    } catch (e: unknown) {
      setRowError((cur) => ({ ...cur, [row.id]: e instanceof Error ? e.message : 'Failed' }));
    } finally {
      setBusyId(null);
    }
  };

  const q = filter.trim().toLowerCase();
  const shown = (data?.invoices ?? []).filter((inv) => {
    const s = (inv.status ?? '').toUpperCase();
    if (status === 'paid' && s !== 'PAID') return false;
    if (status === 'unpaid' && !['UNPAID', 'SCHEDULED', 'PARTIALLY_PAID', 'PAYMENT_PENDING'].includes(s)) return false;
    if (!q) return true;
    return [inv.number, inv.title, inv.customerName].some((v) => v?.toLowerCase().includes(q));
  });

  return (
    <div className="space-y-4">
      {error && <p className="text-xs text-amber-300">{error}</p>}
      {data && data.notInSquare.length > 0 && (
        <section className={`${card} border-amber-500/30 p-3 space-y-2`}>
          <h3 className="text-xs font-bold text-amber-300">Not in Square yet · {data.notInSquare.length}</h3>
          <ul className="divide-y divide-white/5">
            {data.notInSquare.map((r) => (
              <li key={`${r.kind}:${r.id}`} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div className="min-w-0">
                  <p className="text-sm text-white">
                    {r.reference} · {r.customerName} · {money(r.totalCents)}{' '}
                    <span className="text-[11px] text-slate-500">{r.method === 'square_invoice' ? 'Square invoice' : r.method}</span>
                  </p>
                  {(rowError[r.id] || r.error) && <p className="text-[11px] text-amber-300">{rowError[r.id] || r.error}</p>}
                </div>
                <button type="button" onClick={() => void retry(r)} disabled={busyId === r.id} className={btn}>
                  {busyId === r.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                  Send to Square
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Invoice number, job or customer"
            className={`${input} pl-8`}
            aria-label="Filter invoices"
          />
        </div>
        <div className="flex rounded-lg border border-white/10 p-0.5 bg-[#0b0c10] text-[11px] font-bold">
          {(['all', 'unpaid', 'paid'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatus(s)}
              className={`px-3 py-1.5 rounded-md ${status === s ? 'bg-blue-500 text-white' : 'text-slate-400'}`}
            >
              {s === 'all' ? 'All' : s === 'unpaid' ? 'Unpaid' : 'Paid'}
            </button>
          ))}
        </div>
      </div>
      {!data && !error ? (
        <p className="flex items-center gap-2 text-xs text-slate-400">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading from Square…
        </p>
      ) : shown.length ? (
        <ul className={`${card} divide-y divide-white/5`}>
          {shown.map((inv) => (
            <InvoiceRow key={inv.id} inv={inv} showCustomer />
          ))}
        </ul>
      ) : (
        data && <p className="text-xs text-slate-500">No Square invoices match.</p>
      )}
    </div>
  );
};

export const CustomersAdmin: React.FC = () => {
  const [view, setView] = useState<'customers' | 'invoices'>('customers');
  const [q, setQ] = useState('');
  const [results, setResults] = useState<SquareCustomerSummary[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [syncNote, setSyncNote] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const seq = useRef(0);

  const run = useCallback(async (text: string) => {
    const mine = ++seq.current;
    setLoading(true);
    setError(null);
    try {
      const r = await searchSquareCustomers(text);
      if (mine !== seq.current) return;
      setResults(r.customers);
      setSyncNote(r.syncError ? `Customer list may be behind: ${r.syncError}` : null);
    } catch (e: unknown) {
      if (mine === seq.current) setError(e instanceof Error ? e.message : 'Search failed');
    } finally {
      if (mine === seq.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void run(q), q ? 300 : 0);
    return () => clearTimeout(t);
  }, [q, run]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex rounded-lg border border-white/10 p-0.5 bg-[#0b0c10] text-xs font-bold">
          {(['customers', 'invoices'] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => {
                setView(v);
                setOpenId(null);
              }}
              className={`px-4 py-2 rounded-md ${view === v ? 'bg-blue-500 text-white' : 'text-slate-400'}`}
            >
              {v === 'customers' ? 'Customers' : 'Invoices'}
            </button>
          ))}
        </div>
        {view === 'customers' && !openId && (
          <div className="flex gap-2">
            <button
              type="button"
              className={btn}
              onClick={() => {
                setSyncNote('Refreshing from Square…');
                void refreshSquareCustomers()
                  .then(() => run(q))
                  .catch((e: unknown) => setSyncNote(e instanceof Error ? e.message : 'Refresh failed'));
              }}
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
            <button type="button" className={btn} onClick={() => setAdding(true)}>
              <Plus className="w-3.5 h-3.5" /> New customer
            </button>
          </div>
        )}
      </div>

      {view === 'invoices' ? (
        <InvoicesView />
      ) : openId ? (
        <CustomerView id={openId} onBack={() => setOpenId(null)} />
      ) : (
        <>
          {adding && (
            <NewCustomer
              onCancel={() => setAdding(false)}
              onCreated={(c) => {
                setAdding(false);
                setOpenId(c.id);
              }}
            />
          )}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search Square customers by name, phone or email"
              className={`${input} pl-9 py-3`}
              aria-label="Search customers"
              autoFocus
            />
            {loading && <Loader2 className="w-4 h-4 animate-spin text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />}
          </div>
          {syncNote && <p className="text-[11px] text-slate-500">{syncNote}</p>}
          {error && <p className="text-xs text-amber-300">{error}</p>}
          {results && (
            <>
              <p className="text-[11px] text-slate-500">{q.trim().length >= 2 ? `${results.length} found` : 'Recently updated in Square'}</p>
              {results.length ? (
                <ul className={`${card} divide-y divide-white/5`}>
                  {results.map((c) => (
                    <li key={c.id}>
                      <button
                        type="button"
                        onClick={() => setOpenId(c.id)}
                        className="flex w-full items-center gap-3 px-3 py-3 text-left hover:bg-white/5"
                      >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-500/15 text-blue-300">
                          <UserRound className="w-4 h-4" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold text-white truncate">{c.name}</span>
                          <span className="block text-[11px] text-slate-500 truncate">
                            {[c.phone, c.email, c.address].filter(Boolean).join(' · ') || 'No contact details'}
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-slate-500">No Square customers match “{q.trim()}”.</p>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
};
