import { invokeEdgeFunction } from './edgeFunctionErrors';

/** What square-push did with a closed job or receipt. */
export type SquarePushResult = {
  ok: boolean;
  error?: string;
  skipped?: string;
  already?: boolean;
  squareOrderId?: string | null;
  invoiceId?: string | null;
  invoiceUrl?: string | null;
  invoiceNumber?: string | null;
  invoiceStatus?: string | null;
  emailed?: boolean;
  texted?: boolean;
};

/** Put a closed job into Square: a sale for cash / Zelle, or a Square invoice. */
export function pushJobToSquare(bookingId: string): Promise<SquarePushResult> {
  return invokeEdgeFunction<SquarePushResult>('square-push', { bookingId });
}

/** Put a receipt made in the Receipts tab into Square as a sale. */
export function pushReceiptToSquare(receiptId: string): Promise<SquarePushResult> {
  return invokeEdgeFunction<SquarePushResult>('square-push', { receiptId });
}

export type SquareCustomerSummary = {
  id: string;
  name: string;
  company: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  note?: string | null;
  createdAt?: string | null;
};

export type SquareInvoiceSummary = {
  id: string;
  number: string | null;
  title: string | null;
  status: string | null;
  url: string | null;
  amountCents: number | null;
  paidCents: number;
  dueDate: string | null;
  customerId: string | null;
  customerName: string | null;
  createdAt: string | null;
};

export type CustomerJob = {
  id: string;
  reference_code: string;
  status: string;
  services: string[] | null;
  total_estimate: number | null;
  preferred_date: string | null;
  created_at: string;
  vehicle_description: string | null;
  payment_status: string | null;
  booking_source: string | null;
};

export type CustomerReceipt = {
  id: string;
  receipt_number: string;
  total_cents: number;
  payment_method: string;
  paid_on: string;
  vehicle: string | null;
  square_order_id: string | null;
  square_error: string | null;
};

export type CustomerDetail = {
  customer: SquareCustomerSummary;
  jobs: CustomerJob[];
  receipts: CustomerReceipt[];
  invoices: SquareInvoiceSummary[];
};

export type NotInSquare = {
  kind: 'job' | 'receipt';
  id: string;
  reference: string;
  customerName: string;
  totalCents: number;
  method: string;
  error: string | null;
  createdAt: string;
};

type Wrapped<T> = T & { ok: boolean; configured?: boolean; error?: string; syncError?: string | null };

async function call<T>(body: Record<string, unknown>): Promise<Wrapped<T>> {
  const r = await invokeEdgeFunction<Wrapped<T>>('square-customers', body);
  if (r.configured === false) throw new Error('Square is not connected yet.');
  if (!r.ok) throw new Error(r.error || 'Square request failed');
  return r;
}

export const searchSquareCustomers = (q: string) =>
  call<{ customers: SquareCustomerSummary[] }>({ action: 'search', q });
export const getSquareCustomerDetail = (id: string) => call<CustomerDetail>({ action: 'get', id });
export const createSquareCustomer = (c: { name: string; phone?: string; email?: string; address?: string }) =>
  call<{ customer: SquareCustomerSummary }>({ action: 'create', ...c });
export const listSquareInvoices = () =>
  call<{ invoices: SquareInvoiceSummary[]; notInSquare: NotInSquare[] }>({ action: 'invoices' });
export const refreshSquareCustomers = () => call<{ fetched: number }>({ action: 'sync' });

/** 'Paid', 'Unpaid', … for a Square invoice status. */
export function invoiceStatusLabel(status: string | null | undefined): string {
  switch ((status ?? '').toUpperCase()) {
    case 'PAID':
      return 'Paid';
    case 'PARTIALLY_PAID':
      return 'Partly paid';
    case 'UNPAID':
    case 'SCHEDULED':
      return 'Unpaid';
    case 'DRAFT':
      return 'Draft';
    case 'CANCELED':
      return 'Canceled';
    case 'FAILED':
      return 'Failed';
    case 'REFUNDED':
      return 'Refunded';
    case 'PARTIALLY_REFUNDED':
      return 'Partly refunded';
    case 'PAYMENT_PENDING':
      return 'Payment pending';
    default:
      return status || '—';
  }
}
