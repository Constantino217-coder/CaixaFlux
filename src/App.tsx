import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  AlertCircle,
  BarChart3,
  Box,
  Calculator,
  CreditCard,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Plus,
  ReceiptText,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { auth, authFetch, logOut } from './lib/firebase';
import type {
  AdminOverview,
  CashClosure,
  CompanyInvite,
  CompanyMember,
  CurrencyCode,
  Customer,
  DashboardSummary,
  ExchangeRate,
  FinancialEntry,
  FinancialStatus,
  FinancialType,
  OfflineSaleQueueItem,
  PaymentMethod,
  PlanCode,
  Product,
  ReportData,
  Sale,
  StockForecastItem,
  StockMovement,
  SubscriptionPayment,
  SubscriptionPaymentMethod,
  UserProfile,
} from './shared/types';
import {
  CURRENCY_OPTIONS,
  SUBSCRIPTION_PLANS,
  downloadJsonFile,
} from './shared/types';
import { LoginView } from './components/LoginView';
import { OnboardingView } from './components/OnboardingView';
import { SubscriptionView } from './components/SubscriptionView';
import { TeamView } from './components/TeamView';
import { AdminView } from './components/AdminView';
import { DashboardView } from './components/DashboardView';
import { PosView } from './components/PosView';
import { SalesView } from './components/SalesView';
import { InventoryView } from './components/InventoryView';
import { FinancialView } from './components/FinancialView';
import { ReportsView } from './components/ReportsView';
import { CashClosuresView } from './components/CashClosuresView';

type ActiveTab =
  | 'dashboard'
  | 'pos'
  | 'sales'
  | 'cash'
  | 'inventory'
  | 'financial'
  | 'reports'
  | 'team'
  | 'subscription'
  | 'admin';

const BASE_NAV_ITEMS: Array<{
  id: ActiveTab;
  label: string;
  icon: typeof LayoutDashboard;
  proOnly?: boolean;
}> = [
  { id: 'dashboard', label: 'Visão Geral', icon: LayoutDashboard },
  { id: 'pos', label: 'Ponto de Venda', icon: ShoppingBag },
  { id: 'sales', label: 'Vendas', icon: ReceiptText },
  { id: 'cash', label: 'Fecho de Caixa', icon: Calculator },
  { id: 'inventory', label: 'Estoque', icon: Box },
  { id: 'financial', label: 'Financeiro', icon: Wallet, proOnly: true },
  { id: 'reports', label: 'Relatórios', icon: BarChart3, proOnly: true },
  { id: 'team', label: 'Equipa', icon: Users },
  { id: 'subscription', label: 'Assinatura & Backup', icon: CreditCard },
];

const TAB_TITLES: Record<ActiveTab, { title: string; subtitle: string }> = {
  dashboard: {
    title: 'Visão Geral',
    subtitle: 'Resumo operacional de vendas, estoque e resultado financeiro',
  },
  pos: {
    title: 'Ponto de Venda',
    subtitle: 'Registre vendas rápidas (com ou sem cliente) e baixa automática',
  },
  sales: {
    title: 'Histórico de Vendas',
    subtitle: 'Consulte recibos, margens por pedido e realize estornos',
  },
  cash: {
    title: 'Fecho de Caixa Cego',
    subtitle: 'Encerre turnos com contagem cega e auditoria automática de diferenças',
  },
  inventory: {
    title: 'Controle de Estoque',
    subtitle: 'Gerencie produtos, preços, alertas mínimos, movimentações e clientes',
  },
  financial: {
    title: 'Financeiro',
    subtitle: 'Acompanhe fluxo de caixa, contas a pagar e receitas realizadas',
  },
  reports: {
    title: 'Relatórios Financeiros',
    subtitle: 'DRE simplificado, desempenho por produto e exportação gerencial',
  },
  team: {
    title: 'Equipa e Utilizadores',
    subtitle: 'Gerencie acessos e convites da sua empresa',
  },
  subscription: {
    title: 'Assinatura e Backup',
    subtitle: 'Plano mensal, comprovativos de pagamento e cópia de segurança',
  },
  admin: {
    title: 'Administração da Plataforma',
    subtitle: 'Confirme pagamentos por Multicaixa ou transferência e gira empresas',
  },
};

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [adminOverlayOpen, setAdminOverlayOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [dashboard, setDashboard] = useState<DashboardSummary | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [financialEntries, setFinancialEntries] = useState<FinancialEntry[]>([]);
  const [report, setReport] = useState<ReportData | null>(null);
  const [reportDays, setReportDays] = useState(30);
  const [companyPayments, setCompanyPayments] = useState<SubscriptionPayment[]>([]);
  const [teamMembers, setTeamMembers] = useState<CompanyMember[]>([]);
  const [teamInvites, setTeamInvites] = useState<CompanyInvite[]>([]);
  const [adminOverview, setAdminOverview] = useState<AdminOverview | null>(null);
  const [cashClosures, setCashClosures] = useState<CashClosure[]>([]);
  const [currentShiftStart, setCurrentShiftStart] = useState<string | null>(null);
  const [latestExchangeRate, setLatestExchangeRate] = useState<ExchangeRate | null>(null);
  const [exchangeRateHistory, setExchangeRateHistory] = useState<ExchangeRate[]>([]);
  const [forecastItems, setForecastItems] = useState<StockForecastItem[]>([]);
  const [loadingForecast, setLoadingForecast] = useState(false);

  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [offlineQueue, setOfflineQueue] = useState<OfflineSaleQueueItem[]>([]);
  const [syncingOffline, setSyncingOffline] = useState(false);

  const [loadingProfile, setLoadingProfile] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [loadingReport, setLoadingReport] = useState(false);
  const [loadingAdmin, setLoadingAdmin] = useState(false);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const currency: CurrencyCode = profile?.currency ?? 'AOA';
  const currentPlanCode: PlanCode = profile?.subscription?.planCode ?? 'basico';
  const isProPlan = currentPlanCode === 'profissional';
  const hasActiveSubscription = Boolean(profile?.companyId && profile?.subscription?.isCurrentlyActive);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 3400);
  }, []);

  const readJson = async (url: string, init?: RequestInit) => {
    const res = await authFetch(url, init);
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(
        typeof body?.error === 'string'
          ? body.error
          : 'Falha na comunicação com o servidor.',
      );
    }
    return body;
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setFirebaseUser(u);
      setAuthReady(true);
      if (!u) {
        setProfile(null);
        setDashboard(null);
        setProducts([]);
        setMovements([]);
        setCustomers([]);
        setSales([]);
        setFinancialEntries([]);
        setReport(null);
        setCompanyPayments([]);
        setTeamMembers([]);
        setTeamInvites([]);
        setAdminOverview(null);
        setAdminOverlayOpen(false);
      }
    });
    return unsub;
  }, []);

  const loadProfileAndPayments = useCallback(async () => {
    setLoadingProfile(true);
    setGlobalError(null);
    try {
      const [meRes, payRes] = await Promise.all([
        readJson('/api/me'),
        readJson('/api/subscription/payments'),
      ]);
      setProfile(meRes.user);
      setCompanyPayments(payRes.payments ?? []);
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : 'Erro ao carregar conta.');
    } finally {
      setLoadingProfile(false);
    }
  }, []);

  const loadOperationalData = useCallback(async (planCode: PlanCode) => {
    setLoadingData(true);
    setGlobalError(null);
    try {
      const requests: Array<Promise<unknown>> = [
        readJson('/api/dashboard'),
        readJson('/api/products'),
        readJson('/api/stock-movements'),
        readJson('/api/customers'),
        readJson('/api/sales'),
        readJson('/api/company/team'),
        readJson('/api/subscription/payments'),
        readJson('/api/cash-closures'),
      ];
      if (planCode === 'profissional') {
        requests.push(readJson('/api/financial'));
        requests.push(readJson('/api/exchange-rates'));
      }
      const results = (await Promise.all(requests)) as Array<Record<string, unknown>>;
      setDashboard(results[0] as unknown as DashboardSummary);
      const nextProducts = (results[1].products as Product[]) ?? [];
      const nextCustomers = (results[3].customers as Customer[]) ?? [];
      setProducts(nextProducts);
      setMovements((results[2].movements as StockMovement[]) ?? []);
      setCustomers(nextCustomers);
      setSales((results[4].sales as Sale[]) ?? []);
      const teamData = results[5] as { members: CompanyMember[]; invites: CompanyInvite[] };
      setTeamMembers(teamData.members ?? []);
      setTeamInvites(teamData.invites ?? []);
      setCompanyPayments((results[6].payments as SubscriptionPayment[]) ?? []);
      const cashData = results[7] as { closures: CashClosure[]; currentShiftStart: string | null };
      setCashClosures(cashData?.closures ?? []);
      setCurrentShiftStart(cashData?.currentShiftStart ?? null);
      if (planCode === 'profissional' && results[8]) {
        setFinancialEntries((results[8].entries as FinancialEntry[]) ?? []);
      } else {
        setFinancialEntries([]);
      }
      if (planCode === 'profissional' && results[9]) {
        const rateData = results[9] as { latest: ExchangeRate | null; history: ExchangeRate[] };
        setLatestExchangeRate(rateData.latest ?? null);
        setExchangeRateHistory(rateData.history ?? []);
      } else {
        setLatestExchangeRate(null);
        setExchangeRateHistory([]);
      }
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : 'Erro ao carregar dados da empresa.');
    } finally {
      setLoadingData(false);
    }
  }, []);

  const loadForecast = useCallback(async () => {
    setLoadingForecast(true);
    try {
      const data = await readJson('/api/inventory/forecast');
      setForecastItems(data.items ?? []);
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : 'Erro ao calcular previsão de estoque.');
    } finally {
      setLoadingForecast(false);
    }
  }, []);

  const loadReport = useCallback(async (days: number) => {
    setLoadingReport(true);
    try {
      const data = await readJson(`/api/reports?days=${days}`);
      setReport(data);
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : 'Erro ao gerar relatório.');
    } finally {
      setLoadingReport(false);
    }
  }, []);

  const loadAdminOverview = useCallback(async () => {
    setLoadingAdmin(true);
    try {
      const data = await readJson('/api/admin/overview');
      setAdminOverview(data);
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : 'Erro ao carregar administração.');
    } finally {
      setLoadingAdmin(false);
    }
  }, []);

  useEffect(() => {
    if (authReady && firebaseUser) {
      void loadProfileAndPayments();
    }
  }, [authReady, firebaseUser, loadProfileAndPayments]);

  useEffect(() => {
    if (authReady && firebaseUser && hasActiveSubscription && profile?.subscription?.planCode) {
      void loadOperationalData(profile.subscription.planCode);
    }
  }, [authReady, firebaseUser, hasActiveSubscription, profile?.subscription?.planCode, loadOperationalData]);

  useEffect(() => {
    if (authReady && firebaseUser && hasActiveSubscription && isProPlan && activeTab === 'reports') {
      void loadReport(reportDays);
    }
  }, [authReady, firebaseUser, hasActiveSubscription, isProPlan, activeTab, reportDays, loadReport]);

  useEffect(() => {
    if (
      authReady &&
      firebaseUser &&
      profile?.isPlatformAdmin &&
      (activeTab === 'admin' || adminOverlayOpen)
    ) {
      void loadAdminOverview();
    }
  }, [authReady, firebaseUser, profile?.isPlatformAdmin, activeTab, adminOverlayOpen, loadAdminOverview]);

  // Online/offline listeners and Pro offline queue persistence
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    const cid = profile?.companyId;
    if (!cid || !isProPlan) return;
    try {
      const rawQueue = localStorage.getItem(`caixaflux_offline_queue_${cid}`);
      if (rawQueue) {
        const parsed = JSON.parse(rawQueue);
        if (Array.isArray(parsed)) setOfflineQueue(parsed);
      }
      if (products.length === 0) {
        const rawCache = localStorage.getItem(`caixaflux_catalog_${cid}`);
        if (rawCache) {
          const cached = JSON.parse(rawCache);
          if (Array.isArray(cached.products)) setProducts(cached.products);
          if (Array.isArray(cached.customers)) setCustomers(cached.customers);
        }
      }
    } catch {
      // ignore corrupted local storage cache
    }
  }, [profile?.companyId, isProPlan]);

  useEffect(() => {
    const cid = profile?.companyId;
    if (!cid || !isProPlan) return;
    if (products.length > 0 || customers.length > 0) {
      try {
        localStorage.setItem(
          `caixaflux_catalog_${cid}`,
          JSON.stringify({ products, customers, updatedAt: new Date().toISOString() }),
        );
      } catch {
        // ignore quota errors
      }
    }
  }, [profile?.companyId, isProPlan, products, customers]);

  const persistOfflineQueue = useCallback(
    (items: OfflineSaleQueueItem[]) => {
      setOfflineQueue(items);
      const cid = profile?.companyId;
      if (!cid) return;
      try {
        localStorage.setItem(`caixaflux_offline_queue_${cid}`, JSON.stringify(items));
      } catch {
        // ignore quota errors
      }
    },
    [profile?.companyId],
  );

  const syncOfflineQueue = useCallback(async () => {
    if (!isProPlan || !isOnline || offlineQueue.length === 0 || syncingOffline) return;
    setSyncingOffline(true);
    const remaining: OfflineSaleQueueItem[] = [];
    let syncedCount = 0;

    for (const qItem of offlineQueue) {
      try {
        await readJson('/api/sales', {
          method: 'POST',
          body: JSON.stringify({
            customerId: qItem.customerId,
            customerName: qItem.customerName,
            paymentMethod: qItem.paymentMethod,
            discount: qItem.discount,
            notes: qItem.notes,
            clientSaleId: qItem.clientSaleId,
            items: qItem.items.map((it) => ({
              productId: it.productId,
              quantity: it.quantity,
              unitPrice: it.unitPrice,
            })),
          }),
        });
        syncedCount += 1;
      } catch {
        remaining.push(qItem);
      }
    }

    persistOfflineQueue(remaining);
    setSyncingOffline(false);
    if (syncedCount > 0) {
      showToast(`${syncedCount} venda(s) offline sincronizada(s) com sucesso.`);
      if (profile?.subscription?.planCode) {
        await loadOperationalData(profile.subscription.planCode);
      }
    }
  }, [isProPlan, isOnline, offlineQueue, syncingOffline, persistOfflineQueue, showToast, profile?.subscription?.planCode, loadOperationalData]);

  useEffect(() => {
    if (isOnline && isProPlan && offlineQueue.length > 0 && hasActiveSubscription) {
      void syncOfflineQueue();
    }
  }, [isOnline, isProPlan, offlineQueue.length, hasActiveSubscription]);

  const refreshAfterMutation = useCallback(async () => {
    if (!hasActiveSubscription || !profile?.subscription?.planCode) return;
    await loadOperationalData(profile.subscription.planCode);
    if (activeTab === 'reports' && isProPlan) {
      await loadReport(reportDays);
    }
  }, [hasActiveSubscription, profile?.subscription?.planCode, loadOperationalData, activeTab, isProPlan, loadReport, reportDays]);

  // ==================== HANDLERS ====================

  const handleCreateCompany = async (payload: {
    name: string;
    nif?: string;
    phone?: string;
    email?: string;
    currency: CurrencyCode;
    planCode: PlanCode;
  }) => {
    const res = await readJson('/api/company/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setProfile(res.user);
    showToast('Empresa registada. Efetue o pagamento para ativar o acesso.');
  };

  const handleAcceptInvite = async (inviteId: number) => {
    const res = await readJson(`/api/invites/${inviteId}/accept`, { method: 'POST' });
    setProfile(res.user);
    showToast('Convite aceite com sucesso.');
  };

  const handleSubmitSubscriptionPayment = async (payload: {
    planCode: PlanCode;
    paymentMethod: SubscriptionPaymentMethod;
    referenceCode: string;
    payerName: string;
    notes?: string;
    receiptName?: string;
    receiptMime?: string;
    receiptData?: string;
  }) => {
    const res = await readJson('/api/subscription/payments', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setProfile(res.user);
    const payRes = await readJson('/api/subscription/payments');
    setCompanyPayments(payRes.payments ?? []);
    showToast('Comprovativo enviado. Aguardando confirmação administrativa.');
  };

  const handleDownloadBackup = async () => {
    const backup = await readJson('/api/backup');
    const slug = (profile?.company?.name || 'empresa').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    downloadJsonFile(`backup-${slug}-${new Date().toISOString().slice(0, 10)}.json`, backup);
    showToast('Backup completo descarregado.');
  };

  const handleInviteMember = async (payload: { email: string; role: 'manager' | 'seller' }) => {
    await readJson('/api/company/invites', { method: 'POST', body: JSON.stringify(payload) });
    showToast('Convite enviado.');
    await refreshAfterMutation();
  };

  const handleRevokeInvite = async (inviteId: number) => {
    await readJson(`/api/company/invites/${inviteId}`, { method: 'DELETE' });
    showToast('Convite revogado.');
    await refreshAfterMutation();
  };

  const handleRemoveMember = async (userId: number) => {
    await readJson(`/api/company/members/${userId}`, { method: 'DELETE' });
    showToast('Utilizador removido da empresa.');
    await refreshAfterMutation();
  };

  const handleAdminReviewPayment = async (
    paymentId: number,
    action: 'confirmado' | 'rejeitado',
    rejectionReason?: string,
  ) => {
    await readJson(`/api/admin/payments/${paymentId}/review`, {
      method: 'POST',
      body: JSON.stringify({ action, rejectionReason }),
    });
    showToast(action === 'confirmado' ? 'Pagamento confirmado e assinatura ativada!' : 'Pagamento rejeitado.');
    await Promise.all([loadAdminOverview(), loadProfileAndPayments()]);
  };

  const handleAdminToggleCompany = async (companyId: number, action: 'suspender' | 'reativar') => {
    await readJson(`/api/admin/companies/${companyId}/subscription`, {
      method: 'POST',
      body: JSON.stringify({ action }),
    });
    showToast(action === 'suspender' ? 'Assinatura suspensa.' : 'Assinatura reativada.');
    await Promise.all([loadAdminOverview(), loadProfileAndPayments()]);
  };

  const handleCurrencyChange = async (next: CurrencyCode) => {
    try {
      const res = await readJson('/api/me', {
        method: 'PATCH',
        body: JSON.stringify({ currency: next }),
      });
      setProfile(res.user);
      showToast(`Moeda atualizada para ${next}.`);
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : 'Erro ao atualizar moeda.');
    }
  };

  const handleCreateProduct = async (payload: {
    sku: string;
    name: string;
    category: string;
    unit: string;
    costPrice: number;
    salePrice: number;
    stockQuantity: number;
    minStock: number;
  }) => {
    await readJson('/api/products', { method: 'POST', body: JSON.stringify(payload) });
    showToast('Produto cadastrado com sucesso.');
    await refreshAfterMutation();
  };

  const handleUpdateProduct = async (
    id: number,
    payload: {
      sku: string;
      name: string;
      category: string;
      unit: string;
      costPrice: number;
      salePrice: number;
      minStock: number;
      active: boolean;
    },
  ) => {
    await readJson(`/api/products/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
    showToast('Produto atualizado.');
    await refreshAfterMutation();
  };

  const handleDeleteProduct = async (id: number) => {
    await readJson(`/api/products/${id}`, { method: 'DELETE' });
    showToast('Produto excluído.');
    await refreshAfterMutation();
  };

  const handleAdjustStock = async (
    id: number,
    payload: {
      type: 'entrada' | 'saida' | 'ajuste';
      quantity: number;
      reason: string;
      unitCost?: number;
      recordExpense?: boolean;
    },
  ) => {
    await readJson(`/api/products/${id}/stock`, { method: 'POST', body: JSON.stringify(payload) });
    showToast('Estoque movimentado com sucesso.');
    await refreshAfterMutation();
  };

  const handleCreateCustomer = async (payload: {
    name: string;
    phone?: string;
    email?: string;
    document?: string;
  }): Promise<Customer> => {
    const res = await readJson('/api/customers', { method: 'POST', body: JSON.stringify(payload) });
    showToast('Cliente cadastrado.');
    await refreshAfterMutation();
    return res.customer;
  };

  const handleDeleteCustomer = async (id: number) => {
    await readJson(`/api/customers/${id}`, { method: 'DELETE' });
    showToast('Cliente removido.');
    await refreshAfterMutation();
  };

  const handleCreateSale = async (payload: {
    customerId?: number | null;
    customerName?: string;
    paymentMethod: PaymentMethod;
    discount: number;
    notes?: string;
    clientSaleId?: string;
    items: Array<{ productId: number; quantity: number; unitPrice: number }>;
  }): Promise<Sale | { queued: true; item: OfflineSaleQueueItem }> => {
    const enqueueOffline = (): { queued: true; item: OfflineSaleQueueItem } => {
      const subtotal = payload.items.reduce((s, it) => s + it.unitPrice * it.quantity, 0);
      const qItem: OfflineSaleQueueItem = {
        clientSaleId: payload.clientSaleId || `pos-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        createdAt: new Date().toISOString(),
        customerId: payload.customerId ?? null,
        customerName: payload.customerName || 'Cliente Balcão',
        paymentMethod: payload.paymentMethod,
        discount: payload.discount,
        notes: payload.notes,
        total: Math.max(0, subtotal - payload.discount),
        items: payload.items.map((it) => ({
          productId: it.productId,
          productName: products.find((p) => p.id === it.productId)?.name || 'Produto',
          quantity: it.quantity,
          unitPrice: it.unitPrice,
        })),
      };
      persistOfflineQueue([...offlineQueue, qItem]);
      // Decrement local preview stock so operator does not oversell while offline
      setProducts((prev) =>
        prev.map((p) => {
          const match = payload.items.find((it) => it.productId === p.id);
          return match
            ? { ...p, stockQuantity: Math.max(0, p.stockQuantity - match.quantity) }
            : p;
        }),
      );
      showToast('Sem ligação: venda guardada localmente para sincronizar depois.');
      return { queued: true, item: qItem };
    };

    if (isProPlan && !isOnline) {
      return enqueueOffline();
    }

    try {
      const res = await readJson('/api/sales', { method: 'POST', body: JSON.stringify(payload) });
      showToast(`Venda ${res.sale.saleNumber} registrada.`);
      await refreshAfterMutation();
      return res.sale;
    } catch (err) {
      if (isProPlan && err instanceof TypeError) {
        setIsOnline(false);
        return enqueueOffline();
      }
      throw err;
    }
  };

  const handleCreateCashClosure = async (payload: {
    shiftLabel: string;
    openingFloat: number;
    countedCash: number;
    countedMulticaixa: number;
    countedTransfer: number;
    countedCard: number;
    notes?: string;
  }): Promise<CashClosure> => {
    const res = await readJson('/api/cash-closures', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    showToast('Fecho de caixa cego registado.');
    await refreshAfterMutation();
    return res.closure;
  };

  const handleSaveExchangeRate = async (payload: {
    usdToAoa: number;
    eurToAoa: number;
    notes?: string;
  }) => {
    await readJson('/api/exchange-rates', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    showToast('Taxa de câmbio diária atualizada.');
    await refreshAfterMutation();
  };

  const handleCancelSale = async (saleId: number) => {
    await readJson(`/api/sales/${saleId}/cancel`, { method: 'POST' });
    showToast('Venda cancelada e estoque estornado.');
    await refreshAfterMutation();
  };

  const handleCreateEntry = async (payload: {
    type: FinancialType;
    category: string;
    description: string;
    amount: number;
    paymentMethod?: string | null;
    status: FinancialStatus;
    dueDate: string;
  }) => {
    await readJson('/api/financial', { method: 'POST', body: JSON.stringify(payload) });
    showToast('Lançamento registrado.');
    await refreshAfterMutation();
  };

  const handleToggleEntryStatus = async (id: number, status: FinancialStatus) => {
    await readJson(`/api/financial/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    showToast(status === 'pago' ? 'Marcado como pago.' : 'Marcado como pendente.');
    await refreshAfterMutation();
  };

  const handleDeleteEntry = async (id: number) => {
    await readJson(`/api/financial/${id}`, { method: 'DELETE' });
    showToast('Lançamento excluído.');
    await refreshAfterMutation();
  };

  // ==================== GATE RENDERING ====================

  if (!authReady || (firebaseUser && loadingProfile && !profile)) {
    return (
      <div className="min-h-screen bg-[#F8F9FB] flex items-center justify-center">
        <div className="text-sm text-slate-500">Carregando CaixaFlux...</div>
      </div>
    );
  }

  if (!firebaseUser) {
    return <LoginView />;
  }

  if (!profile) {
    if (!globalError) {
      return (
        <div className="min-h-screen bg-[#F8F9FB] flex items-center justify-center">
          <div className="text-sm text-slate-500">Carregando CaixaFlux...</div>
        </div>
      );
    }

    return (
      <div className="min-h-screen bg-[#F8F9FB] flex items-center justify-center px-6">
        <div className="w-full max-w-md bg-white border border-[#E4E7EC] rounded-xl p-8 text-center">
          <div className="mx-auto w-11 h-11 rounded-full bg-red-50 flex items-center justify-center">
            <AlertCircle className="w-5 h-5 text-red-600" strokeWidth={1.75} />
          </div>
          <h1 className="mt-4 font-display text-lg font-semibold text-[#0F172A]">
            Não foi possível carregar sua conta
          </h1>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            {globalError}
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => void loadProfileAndPayments()}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F172A] hover:bg-[#1E293B] rounded-lg transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" strokeWidth={1.75} />
              <span>Tentar novamente</span>
            </button>
            <button
              type="button"
              onClick={() => void logOut()}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 border border-[#E4E7EC] hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" strokeWidth={1.75} />
              <span>Sair</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Platform Admin overlay accessible even before their own company is active
  if (adminOverlayOpen && profile?.isPlatformAdmin) {
    return (
      <div className="min-h-screen bg-[#F8F9FB]">
        <header className="h-16 bg-white border-b border-[#E4E7EC] px-6 flex items-center justify-between">
          <span className="font-display text-lg font-bold text-[#0F172A]">
            CaixaFlux · Administração
          </span>
          <button
            type="button"
            onClick={() => void logOut()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-[#E4E7EC] rounded-lg cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sair</span>
          </button>
        </header>
        <main className="max-w-6xl mx-auto p-6">
          <AdminView
            overview={adminOverview}
            loading={loadingAdmin}
            onReviewPayment={handleAdminReviewPayment}
            onToggleCompanyStatus={handleAdminToggleCompany}
            onBack={() => setAdminOverlayOpen(false)}
          />
        </main>
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 bg-[#0F172A] text-white text-xs font-medium px-4 py-2.5 rounded-lg shadow-lg">
            {toast}
          </div>
        )}
      </div>
    );
  }

  // Step 1: User has no company yet → Onboarding (create company or accept invite)
  if (profile && !profile.companyId) {
    return (
      <>
        <OnboardingView
          profile={profile}
          onCreateCompany={handleCreateCompany}
          onAcceptInvite={handleAcceptInvite}
          onOpenAdmin={() => setAdminOverlayOpen(true)}
          onLogout={() => void logOut()}
        />
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 bg-[#0F172A] text-white text-xs font-medium px-4 py-2.5 rounded-lg shadow-lg">
            {toast}
          </div>
        )}
      </>
    );
  }

  // Step 2: Company exists, but subscription is NOT active → Payment & Approval Gate
  if (profile && !hasActiveSubscription) {
    return (
      <>
        <SubscriptionView
          profile={profile}
          payments={companyPayments}
          isGateScreen
          onSubmitPayment={handleSubmitSubscriptionPayment}
          onOpenAdmin={profile.isPlatformAdmin ? () => setAdminOverlayOpen(true) : undefined}
          onLogout={() => void logOut()}
        />
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 bg-[#0F172A] text-white text-xs font-medium px-4 py-2.5 rounded-lg shadow-lg">
            {toast}
          </div>
        )}
      </>
    );
  }

  // ==================== ACTIVE SUBSCRIPTION WORKSPACE ====================

  const navItems = profile?.isPlatformAdmin
    ? [...BASE_NAV_ITEMS, { id: 'admin' as ActiveTab, label: 'Administração', icon: ShieldCheck }]
    : BASE_NAV_ITEMS;

  const currentMeta = TAB_TITLES[activeTab];
  const activePlan = SUBSCRIPTION_PLANS[currentPlanCode];
  const userInitial = (firebaseUser.displayName || firebaseUser.email || 'U').charAt(0).toUpperCase();

  const renderUpgradeCard = (featureName: string) => (
    <div className="bg-white border border-[#E4E7EC] rounded-xl p-10 max-w-xl">
      <div className="flex items-center gap-2.5 text-amber-700">
        <Lock className="w-5 h-5" />
        <span className="text-xs font-semibold">Recurso do plano Profissional</span>
      </div>
      <h2 className="mt-3 font-display text-2xl font-semibold text-[#0F172A]">
        Desbloqueie {featureName}
      </h2>
      <p className="mt-2 text-sm text-slate-600 leading-relaxed">
        A sua empresa está atualmente no plano <strong>Básico</strong>. Atualize para o plano{' '}
        <strong>Profissional</strong> para aceder ao módulo Financeiro completo, Relatórios e DRE
        gerencial, produtos ilimitados e Backup completo em JSON.
      </p>
      <button
        type="button"
        onClick={() => setActiveTab('subscription')}
        className="mt-6 px-5 py-2.5 text-sm font-medium text-white bg-[#0F172A] hover:bg-[#1E293B] rounded-lg cursor-pointer"
      >
        Atualizar para Profissional
      </button>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8F9FB] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-white border-r border-[#E4E7EC] no-print">
        <div className="h-16 px-6 flex items-center border-b border-[#E4E7EC]">
          <span className="font-display text-xl font-bold tracking-tight text-[#0F172A] whitespace-nowrap">
            CaixaFlux
          </span>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const locked = item.proOnly && !isProPlan;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#0F172A] text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-[#0F172A]'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                  <span className="truncate">{item.label}</span>
                </span>
                {locked && (
                  <Lock
                    className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-slate-300' : 'text-slate-400'}`}
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#E4E7EC] space-y-3">
          {profile?.company && (
            <div className="text-[11px] text-slate-500 pb-2 border-b border-[#F1F5F9]">
              <div className="font-medium text-[#0F172A] truncate">{profile.company.name}</div>
              <div className="mt-0.5">Plano {activePlan.name}</div>
            </div>
          )}
          <div className="flex items-center gap-3">
            {firebaseUser.photoURL ? (
              <img
                src={firebaseUser.photoURL}
                alt={firebaseUser.displayName || 'Utilizador'}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full object-cover shrink-0 border border-[#E4E7EC]"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-slate-200 text-[#0F172A] flex items-center justify-center text-xs font-semibold shrink-0">
                {userInitial}
              </div>
            )}
            <div className="min-w-0">
              <div className="text-xs font-medium text-[#0F172A] truncate">
                {firebaseUser.displayName || 'Operador'}
              </div>
              <div className="text-[11px] text-slate-500 truncate">{firebaseUser.email}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void logOut()}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 border border-[#E4E7EC] hover:bg-slate-50 rounded-lg cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sair</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-white h-full flex flex-col border-r border-[#E4E7EC] z-10">
            <div className="h-16 px-5 flex items-center justify-between border-b border-[#E4E7EC]">
              <span className="font-display text-lg font-bold text-[#0F172A]">CaixaFlux</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg ${
                      active
                        ? 'bg-[#0F172A] text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-[#E4E7EC]">
              <button
                type="button"
                onClick={() => void logOut()}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 border border-[#E4E7EC] rounded-lg"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sair</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white border-b border-[#E4E7EC] px-4 lg:px-8 flex items-center justify-between gap-4 no-print sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir menu"
              className="lg:hidden p-2 text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-lg font-semibold text-[#0F172A] truncate">
                {currentMeta.title}
              </h1>
              <p className="hidden sm:block text-xs text-slate-500 truncate">
                {currentMeta.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <select
              value={currency}
              onChange={(e) => void handleCurrencyChange(e.target.value as CurrencyCode)}
              aria-label="Moeda"
              className="px-2.5 py-1.5 text-xs font-mono font-medium bg-white border border-[#D0D5DD] rounded-lg text-slate-700 cursor-pointer"
            >
              {CURRENCY_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.label}
                </option>
              ))}
            </select>

            {activeTab !== 'pos' && (
              <button
                type="button"
                onClick={() => setActiveTab('pos')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0F766E] hover:bg-[#0D655E] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" strokeWidth={2} />
                <span>Nova Venda</span>
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8 max-w-[1440px] w-full mx-auto">
          {globalError && (
            <div className="mb-5 flex items-center justify-between gap-4 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg px-4 py-3 no-print">
              <span>{globalError}</span>
              <button
                type="button"
                onClick={() => setGlobalError(null)}
                className="text-red-700 hover:text-red-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {activeTab === 'dashboard' && (
            <DashboardView
              data={dashboard}
              loading={loadingData}
              currency={currency}
              onNavigate={setActiveTab}
            />
          )}

          {activeTab === 'pos' && (
            <PosView
              products={products}
              customers={customers}
              currency={currency}
              onCreateSale={handleCreateSale}
              onCreateCustomer={handleCreateCustomer}
              onNavigateInventory={() => setActiveTab('inventory')}
              isProPlan={isProPlan}
              exchangeRate={latestExchangeRate}
              isOnline={isOnline}
              offlineQueueCount={offlineQueue.length}
              syncingOffline={syncingOffline}
              onSyncOffline={syncOfflineQueue}
            />
          )}

          {activeTab === 'sales' && (
            <SalesView
              sales={sales}
              loading={loadingData}
              currency={currency}
              onCancelSale={handleCancelSale}
              onNavigatePos={() => setActiveTab('pos')}
            />
          )}

          {activeTab === 'cash' && profile && (
            <CashClosuresView
              closures={cashClosures}
              currentShiftStart={currentShiftStart}
              userRole={profile.role}
              loading={loadingData}
              currency={currency}
              onCreateClosure={handleCreateCashClosure}
            />
          )}

          {activeTab === 'inventory' && (
            <InventoryView
              products={products}
              movements={movements}
              customers={customers}
              loading={loadingData}
              currency={currency}
              onCreateProduct={handleCreateProduct}
              onUpdateProduct={handleUpdateProduct}
              onDeleteProduct={handleDeleteProduct}
              onAdjustStock={handleAdjustStock}
              onCreateCustomer={handleCreateCustomer}
              onDeleteCustomer={handleDeleteCustomer}
              isProPlan={isProPlan}
              forecastItems={forecastItems}
              loadingForecast={loadingForecast}
              onUpgradeClick={() => setActiveTab('subscription')}
              onOpenForecast={() => void loadForecast()}
            />
          )}

          {activeTab === 'financial' &&
            (isProPlan ? (
              <FinancialView
                entries={financialEntries}
                loading={loadingData}
                currency={currency}
                onCreateEntry={handleCreateEntry}
                onToggleStatus={handleToggleEntryStatus}
                onDeleteEntry={handleDeleteEntry}
                userRole={profile?.role ?? 'seller'}
                latestExchangeRate={latestExchangeRate}
                exchangeRateHistory={exchangeRateHistory}
                onSaveExchangeRate={handleSaveExchangeRate}
              />
            ) : (
              renderUpgradeCard('o módulo Financeiro')
            ))}

          {activeTab === 'reports' &&
            (isProPlan ? (
              <ReportsView
                report={report}
                loading={loadingReport}
                periodDays={reportDays}
                currency={currency}
                onChangePeriod={setReportDays}
              />
            ) : (
              renderUpgradeCard('os Relatórios e DRE')
            ))}

          {activeTab === 'team' && profile && (
            <TeamView
              profile={profile}
              members={teamMembers}
              invites={teamInvites}
              loading={loadingData}
              onInviteMember={handleInviteMember}
              onRevokeInvite={handleRevokeInvite}
              onRemoveMember={handleRemoveMember}
            />
          )}

          {activeTab === 'subscription' && profile && (
            <SubscriptionView
              profile={profile}
              payments={companyPayments}
              onSubmitPayment={handleSubmitSubscriptionPayment}
              onDownloadBackup={handleDownloadBackup}
            />
          )}

          {activeTab === 'admin' && profile?.isPlatformAdmin && (
            <AdminView
              overview={adminOverview}
              loading={loadingAdmin}
              onReviewPayment={handleAdminReviewPayment}
              onToggleCompanyStatus={handleAdminToggleCompany}
            />
          )}
        </main>
      </div>

      {/* Subtle toast notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-[#0F172A] text-white text-xs font-medium px-4 py-2.5 rounded-lg shadow-lg no-print">
          {toast}
        </div>
      )}
    </div>
  );
}
