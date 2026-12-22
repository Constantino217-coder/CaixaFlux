export type CurrencyCode = 'AOA' | 'BRL' | 'EUR' | 'USD';

export type PlanCode = 'basico' | 'profissional';

export type CompanyRole = 'owner' | 'manager' | 'seller';

export type SubscriptionStatus = 'pendente' | 'ativa' | 'expirada' | 'suspensa';

export type SubscriptionPaymentMethod = 'multicaixa' | 'transferencia';

export type SubscriptionPaymentStatus = 'pendente' | 'confirmado' | 'rejeitado';

export type PaymentMethod =
  | 'multicaixa'
  | 'pix'
  | 'cartao_credito'
  | 'cartao_debito'
  | 'dinheiro'
  | 'transferencia';

export type SaleStatus = 'concluida' | 'cancelada';

export type MovementType = 'entrada' | 'saida' | 'ajuste' | 'venda' | 'estorno';

export type FinancialType = 'receita' | 'despesa';

export type FinancialStatus = 'pago' | 'pendente';

export interface PlanDefinition {
  code: PlanCode;
  name: string;
  tagline: string;
  monthlyPriceAOA: number;
  maxUsers: number;
  maxProducts: number;
  hasFinancialModule: boolean;
  hasReportsModule: boolean;
  hasBackupModule: boolean;
  hasOfflinePos: boolean;
  hasExchangeRates: boolean;
  hasStockForecast: boolean;
  hasBlindCashClosure: boolean;
  features: string[];
}

export const SUBSCRIPTION_PLANS: Record<PlanCode, PlanDefinition> = {
  basico: {
    code: 'basico',
    name: 'Básico',
    tagline: 'Para pequenos comércios e lojas em início de operação',
    monthlyPriceAOA: 18000,
    maxUsers: 3,
    maxProducts: 100,
    hasFinancialModule: false,
    hasReportsModule: false,
    hasBackupModule: false,
    hasOfflinePos: false,
    hasExchangeRates: false,
    hasStockForecast: false,
    hasBlindCashClosure: true,
    features: [
      'Até 3 utilizadores na mesma empresa',
      'Até 100 produtos cadastrados',
      'Ponto de Venda (PDV) com venda sem cliente',
      'Fecho de Caixa Cego por turno',
      'Histórico de vendas com recibo imprimível',
      'Controle de estoque e movimentações',
      'Cadastro de clientes',
      'Anexo do comprovativo na assinatura',
    ],
  },
  profissional: {
    code: 'profissional',
    name: 'Profissional',
    tagline: 'Para empresas que precisam de controle financeiro e operação resiliente',
    monthlyPriceAOA: 49000,
    maxUsers: 50,
    maxProducts: 10000,
    hasFinancialModule: true,
    hasReportsModule: true,
    hasBackupModule: true,
    hasOfflinePos: true,
    hasExchangeRates: true,
    hasStockForecast: true,
    hasBlindCashClosure: true,
    features: [
      'Até 50 utilizadores na mesma empresa',
      'Produtos ilimitados no estoque',
      'Tudo incluído no plano Básico',
      'PDV Resiliente (Modo Offline com sincronização automática)',
      'Câmbio Diário Integrado (AOA ↔ USD / EUR)',
      'Previsão de Ruptura de Estoque e sugestão de compra',
      'Módulo Financeiro (contas a pagar e receber)',
      'Relatórios gerenciais, DRE e gráficos por período',
      'Exportação CSV e Backup completo em JSON',
    ],
  },
};

export const MANUAL_PAYMENT_INSTRUCTIONS = {
  bankName: 'Banco Millennium Atlântico',
  accountHolder: '',
  iban: '0055.0000.1062.6856.1018.3',
  multicaixaExpress: '958278814',
  entityCode: '',
};

export interface CompanyInfo {
  id: number;
  name: string;
  nif: string | null;
  phone: string | null;
  email: string | null;
  currency: CurrencyCode;
  createdAt: string;
}

export interface SubscriptionInfo {
  id: number;
  companyId: number;
  planCode: PlanCode;
  status: SubscriptionStatus;
  priceAmount: number;
  currency: CurrencyCode;
  billingCycle: string;
  startedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
  isCurrentlyActive: boolean;
  daysRemaining: number | null;
}

export interface SubscriptionPayment {
  id: number;
  companyId: number;
  companyName?: string;
  subscriptionId: number;
  planCode: PlanCode;
  amount: number;
  currency: CurrencyCode;
  paymentMethod: SubscriptionPaymentMethod;
  referenceCode: string;
  payerName: string;
  notes: string | null;
  status: SubscriptionPaymentStatus;
  reviewedAt: string | null;
  rejectionReason: string | null;
  hasReceipt?: boolean;
  receiptName?: string | null;
  receiptMime?: string | null;
  createdAt: string;
}

export interface CompanyMember {
  id: number;
  email: string;
  displayName: string | null;
  role: CompanyRole;
  createdAt: string;
}

export interface CompanyInvite {
  id: number;
  companyId: number;
  companyName?: string;
  email: string;
  role: 'manager' | 'seller';
  status: 'pendente' | 'aceite' | 'revogado';
  createdAt: string;
}

export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  displayName: string | null;
  businessName: string;
  currency: CurrencyCode;
  companyId: number | null;
  role: CompanyRole;
  isPlatformAdmin: boolean;
  company: CompanyInfo | null;
  subscription: SubscriptionInfo | null;
  pendingPayment: SubscriptionPayment | null;
  pendingInvitesForUser: CompanyInvite[];
}

export interface AdminOverview {
  companies: Array<{
    id: number;
    name: string;
    nif: string | null;
    email: string | null;
    currency: CurrencyCode;
    membersCount: number;
    subscription: SubscriptionInfo | null;
    createdAt: string;
  }>;
  payments: SubscriptionPayment[];
  pendingCount: number;
  activeCompaniesCount: number;
  confirmedRevenueAOA: number;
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

export interface CashClosure {
  id: number;
  companyId: number;
  closedByName: string;
  shiftLabel: string;
  openingFloat: number;
  countedCash: number;
  countedMulticaixa: number;
  countedTransfer: number;
  countedCard: number;
  expectedCash: number | null;
  expectedMulticaixa: number | null;
  expectedTransfer: number | null;
  expectedCard: number | null;
  totalCounted: number;
  totalExpected: number | null;
  difference: number | null;
  salesCount: number;
  periodStart: string;
  periodEnd: string;
  notes: string | null;
  createdAt: string;
}

export interface ExchangeRate {
  id: number;
  usdToAoa: number;
  eurToAoa: number;
  rateDate: string;
  notes: string | null;
  createdAt: string;
}

export type StockRiskLevel = 'esgotado' | 'critico' | 'atencao' | 'saudavel' | 'sem_giro';

export interface StockForecastItem {
  productId: number;
  sku: string;
  name: string;
  category: string;
  unit: string;
  stockQuantity: number;
  minStock: number;
  costPrice: number;
  salePrice: number;
  soldLast30Days: number;
  avgDailySales: number;
  daysOfCover: number | null;
  riskLevel: StockRiskLevel;
  suggestedRestockQty: number;
  estimatedRestockCost: number;
}

export interface OfflineSaleQueueItem {
  clientSaleId: string;
  createdAt: string;
  customerId: number | null;
  customerName: string;
  paymentMethod: PaymentMethod;
  discount: number;
  notes?: string;
  total: number;
  items: Array<{
    productId: number;
    productName: string;
    quantity: number;
    unitPrice: number;
  }>;
}

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  multicaixa: 'Multicaixa / TPA',
  pix: 'PIX / Instantâneo',
  cartao_credito: 'Cartão de Crédito',
  cartao_debito: 'Cartão de Débito',
  dinheiro: 'Dinheiro / Numerário',
  transferencia: 'Transferência Bancária',
};

export const PAYMENT_METHOD_SHORT: Record<PaymentMethod, string> = {
  multicaixa: 'Multicaixa',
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

export const ROLE_LABELS: Record<CompanyRole, string> = {
  owner: 'Proprietário',
  manager: 'Gestor',
  seller: 'Vendedor',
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
  'Aluguel / Renda',
  'Salários',
  'Impostos',
  'Marketing',
  'Energia / Água',
  'Internet / Software',
  'Logística / Transporte',
  'Manutenção',
  'Outros',
];

export const REVENUE_CATEGORIES = [
  'Vendas',
  'Serviços',
  'Comissões',
  'Outras Receitas',
];

export const CURRENCY_OPTIONS: Array<{ code: CurrencyCode; label: string }> = [
  { code: 'AOA', label: 'AOA (Kz)' },
  { code: 'BRL', label: 'BRL (R$)' },
  { code: 'EUR', label: 'EUR (€)' },
  { code: 'USD', label: 'USD ($)' },
];

export function formatMoney(value: number, currency: CurrencyCode = 'AOA'): string {
  const amount = Number.isFinite(value) ? value : 0;
  if (currency === 'AOA') {
    const formatted = new Intl.NumberFormat('pt-AO', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
    return `${formatted} Kz`;
  }
  const locale = currency === 'EUR' ? 'pt-PT' : currency === 'USD' ? 'en-US' : 'pt-BR';
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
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

export function downloadJsonFile(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
