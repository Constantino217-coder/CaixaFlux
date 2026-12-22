export type CurrencyCode = 'BRL' | 'EUR' | 'USD';

export type PaymentMethod =
  | 'pix'
  | 'cartao_credito'
  | 'cartao_debito'
  | 'dinheiro'
  | 'transferencia';

export type SaleStatus = 'concluida' | 'cancelada';

export type MovementType = 'entrada' | 'saida' | 'ajuste' | 'venda' | 'estorno';

export type FinancialType = 'receita' | 'despesa';

export type FinancialStatus = 'pago' | 'pendente';

export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  displayName: string | null;
  businessName: string;
  currency: CurrencyCode;
}

export interface Product {
  id: number;
  sku: string;
  name: string;
  category: string;
  unit: string;
  costPrice: number;
  salePrice: number;
  stockQuantity: number;
  minStock: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StockMovement {
  id: number;
  productId: number;
  productName: string;
  productSku: string;
  type: MovementType;
  quantityDelta: number;
  previousStock: number;
  newStock: number;
  reason: string;
  unitCost: number | null;
  createdAt: string;
}

export interface Customer {
  id: number;
  name: string;
  phone: string | null;
  email: string | null;
  document: string | null;
  createdAt: string;
}

export interface SaleItem {
  id: number;
  productId: number | null;
  productName: string;
  productSku: string;
  quantity: number;
  unitPrice: number;
  unitCost: number;
  lineTotal: number;
}

export interface Sale {
  id: number;
  saleNumber: string;
  customerId: number | null;
  customerName: string;
  paymentMethod: PaymentMethod;
  status: SaleStatus;
  subtotal: number;
  discount: number;
  total: number;
  totalCost: number;
  notes: string | null;
  saleDate: string;
  items: SaleItem[];
}

export interface FinancialEntry {
  id: number;
  saleId: number | null;
  type: FinancialType;
  category: string;
  description: string;
  amount: number;
  paymentMethod: string | null;
  status: FinancialStatus;
  dueDate: string;
  paidDate: string | null;
  createdAt: string;
}

export interface DashboardSummary {
  totalRevenue: number;
  previousRevenue: number;
  totalExpenses: number;
  grossProfit: number;
  netProfit: number;
  netMarginPct: number;
  salesCount: number;
  averageTicket: number;
  inventoryValueCost: number;
  inventoryValueRetail: number;
  totalProducts: number;
  lowStockProducts: Product[];
  outOfStockCount: number;
  pendingPayables: number;
  pendingReceivables: number;
  cashflowSeries: Array<{
    date: string;
    label: string;
    receita: number;
    despesa: number;
    lucro: number;
  }>;
  recentSales: Sale[];
}

export interface ReportData {
  periodDays: number;
  grossRevenue: number;
  discounts: number;
  netRevenue: number;
  costOfGoodsSold: number;
  grossProfit: number;
  operatingExpenses: number;
  extraRevenues: number;
  netProfit: number;
  grossMarginPct: number;
  netMarginPct: number;
  salesCount: number;
  cancelledCount: number;
  averageTicket: number;
  seriesByDay: Array<{
    date: string;
    label: string;
    receita: number;
    cmv: number;
    despesas: number;
    lucro: number;
  }>;
  topProducts: Array<{
    productName: string;
    productSku: string;
    quantitySold: number;
    revenue: number;
    cost: number;
    profit: number;
  }>;
  byPaymentMethod: Array<{
    method: PaymentMethod;
    label: string;
    count: number;
    total: number;
  }>;
  byExpenseCategory: Array<{
    category: string;
    total: number;
  }>;
  byProductCategory: Array<{
    category: string;
    revenue: number;
    quantity: number;
  }>;
}

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  pix: 'PIX / Transferência Instantânea',
  cartao_credito: 'Cartão de Crédito',
  cartao_debito: 'Cartão de Débito',
  dinheiro: 'Dinheiro',
  transferencia: 'Transferência Bancária',
};

export const PAYMENT_METHOD_SHORT: Record<PaymentMethod, string> = {
  pix: 'PIX',
  cartao_credito: 'Crédito',
  cartao_debito: 'Débito',
  dinheiro: 'Dinheiro',
  transferencia: 'Transferência',
};

export const MOVEMENT_TYPE_LABELS: Record<MovementType, string> = {
  entrada: 'Entrada',
  saida: 'Saída',
  ajuste: 'Ajuste',
  venda: 'Venda',
  estorno: 'Estorno',
};

export const PRODUCT_CATEGORIES = [
  'Eletrônicos',
  'Informática',
  'Acessórios',
  'Vestuário',
  'Alimentos & Bebidas',
  'Casa & Escritório',
  'Saúde & Beleza',
  'Serviços',
  'Outros',
];

export const EXPENSE_CATEGORIES = [
  'Fornecedores',
  'Aluguel',
  'Salários',
  'Impostos',
  'Marketing',
  'Energia / Água',
  'Internet / Software',
  'Logística / Frete',
  'Manutenção',
  'Outros',
];

export const REVENUE_CATEGORIES = [
  'Vendas',
  'Serviços',
  'Comissões',
  'Outras Receitas',
];

export function formatMoney(value: number, currency: CurrencyCode = 'BRL'): string {
  const locale = currency === 'EUR' ? 'pt-PT' : currency === 'USD' ? 'en-US' : 'pt-BR';
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(value) ? value : 0);
}

export function formatDateShort(dateStr: string): string {
  if (!dateStr) return '—';
  const normalized = dateStr.length === 10 ? `${dateStr}T12:00:00` : dateStr;
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(d);
}

export function formatDateTime(dateStr: string): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function exportToCsv(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const escape = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes('"') || str.includes(';') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent =
    '\uFEFF' +
    [headers.map(escape).join(';'), ...rows.map((r) => r.map(escape).join(';'))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
