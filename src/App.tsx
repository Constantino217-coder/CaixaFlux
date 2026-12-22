import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  BarChart3,
  Box,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  ReceiptText,
  ShoppingBag,
  Wallet,
  X,
} from 'lucide-react';
import { auth, authFetch, logOut } from './lib/firebase';
import type {
  CurrencyCode,
  Customer,
  DashboardSummary,
  FinancialEntry,
  FinancialStatus,
  FinancialType,
  PaymentMethod,
  Product,
  ReportData,
  Sale,
  StockMovement,
  UserProfile,
} from './shared/types';
import { LoginView } from './components/LoginView';
import { DashboardView } from './components/DashboardView';
import { PosView } from './components/PosView';
import { SalesView } from './components/SalesView';
import { InventoryView } from './components/InventoryView';
import { FinancialView } from './components/FinancialView';
import { ReportsView } from './components/ReportsView';

type ActiveTab = 'dashboard' | 'pos' | 'sales' | 'inventory' | 'financial' | 'reports';

const NAV_ITEMS: Array<{ id: ActiveTab; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Visão Geral', icon: LayoutDashboard },
  { id: 'pos', label: 'Ponto de Venda', icon: ShoppingBag },
  { id: 'sales', label: 'Vendas', icon: ReceiptText },
  { id: 'inventory', label: 'Estoque', icon: Box },
  { id: 'financial', label: 'Financeiro', icon: Wallet },
  { id: 'reports', label: 'Relatórios', icon: BarChart3 },
];

const TAB_TITLES: Record<ActiveTab, { title: string; subtitle: string }> = {
  dashboard: {
    title: 'Visão Geral',
    subtitle: 'Resumo operacional de vendas, estoque e resultado financeiro',
  },
  pos: {
    title: 'Ponto de Venda',
    subtitle: 'Registre vendas rápidas com baixa automática no estoque',
  },
  sales: {
    title: 'Histórico de Vendas',
    subtitle: 'Consulte recibos, margens por pedido e realize estornos',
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
};

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [dashboard, setDashboard] = useState<DashboardSummary | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [financialEntries, setFinancialEntries] = useState<FinancialEntry[]>([]);
  const [report, setReport] = useState<ReportData | null>(null);
  const [reportDays, setReportDays] = useState(30);

  const [loadingData, setLoadingData] = useState(false);
  const [loadingReport, setLoadingReport] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const currency: CurrencyCode = profile?.currency ?? 'BRL';

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 3200);
  }, []);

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
      }
    });
    return unsub;
  }, []);

  const readJson = async (url: string, init?: RequestInit) => {
    const res = await authFetch(url, init);
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(typeof body?.error === 'string' ? body.error : 'Falha na comunicação com o servidor.');
    }
    return body;
  };

  const loadAll = useCallback(async () => {
    setLoadingData(true);
    setGlobalError(null);
    try {
      const [meRes, dashRes, prodRes, movRes, custRes, salesRes, finRes] = await Promise.all([
        readJson('/api/me'),
        readJson('/api/dashboard'),
        readJson('/api/products'),
        readJson('/api/stock-movements'),
        readJson('/api/customers'),
        readJson('/api/sales'),
        readJson('/api/financial'),
      ]);
      setProfile(meRes.user);
      setDashboard(dashRes);
      setProducts(prodRes.products);
      setMovements(movRes.movements);
      setCustomers(custRes.customers);
      setSales(salesRes.sales);
      setFinancialEntries(finRes.entries);
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : 'Erro ao carregar dados.');
    } finally {
      setLoadingData(false);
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

  useEffect(() => {
    if (authReady && firebaseUser) {
      void loadAll();
    }
  }, [authReady, firebaseUser, loadAll]);

  useEffect(() => {
    if (authReady && firebaseUser && activeTab === 'reports') {
      void loadReport(reportDays);
    }
  }, [authReady, firebaseUser, activeTab, reportDays, loadReport]);

  const refreshAfterMutation = useCallback(async () => {
    await loadAll();
    if (activeTab === 'reports') {
      await loadReport(reportDays);
    }
  }, [loadAll, loadReport, activeTab, reportDays]);

  const handleSeedSample = async () => {
    setSeeding(true);
    setGlobalError(null);
    try {
      const res = await readJson('/api/seed', { method: 'POST' });
      showToast(res.message);
      await refreshAfterMutation();
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : 'Erro ao carregar exemplo.');
    } finally {
      setSeeding(false);
    }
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
    await loadAll();
    return res.customer;
  };

  const handleDeleteCustomer = async (id: number) => {
    await readJson(`/api/customers/${id}`, { method: 'DELETE' });
    showToast('Cliente removido.');
    await loadAll();
  };

  const handleCreateSale = async (payload: {
    customerId?: number | null;
    customerName?: string;
    paymentMethod: PaymentMethod;
    discount: number;
    notes?: string;
    items: Array<{ productId: number; quantity: number; unitPrice: number }>;
  }): Promise<Sale> => {
    const res = await readJson('/api/sales', { method: 'POST', body: JSON.stringify(payload) });
    showToast(`Venda ${res.sale.saleNumber} registrada.`);
    await refreshAfterMutation();
    return res.sale;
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

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F8F9FB] flex items-center justify-center">
        <div className="text-sm text-slate-500">Carregando CaixaFlux...</div>
      </div>
    );
  }

  if (!firebaseUser) {
    return <LoginView />;
  }

  const currentMeta = TAB_TITLES[activeTab];
  const userInitial = (firebaseUser.displayName || firebaseUser.email || 'U').charAt(0).toUpperCase();

  return (
    <div className="min-h-screen bg-[#F8F9FB] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:shrink-0 bg-white border-r border-[#E4E7EC] no-print">
        <div className="h-16 px-6 flex items-center border-b border-[#E4E7EC]">
          <span className="font-display text-xl font-bold tracking-tight text-[#0F172A] whitespace-nowrap">
            CaixaFlux
          </span>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#0F172A] text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-[#0F172A]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#E4E7EC] space-y-3">
          <div className="flex items-center gap-3">
            {firebaseUser.photoURL ? (
              <img
                src={firebaseUser.photoURL}
                alt={firebaseUser.displayName || 'Usuário'}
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
              {NAV_ITEMS.map((item) => {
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
              <option value="BRL">BRL (R$)</option>
              <option value="EUR">EUR (€)</option>
              <option value="USD">USD ($)</option>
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
              onSeedSampleData={handleSeedSample}
              seeding={seeding}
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
            />
          )}

          {activeTab === 'financial' && (
            <FinancialView
              entries={financialEntries}
              loading={loadingData}
              currency={currency}
              onCreateEntry={handleCreateEntry}
              onToggleStatus={handleToggleEntryStatus}
              onDeleteEntry={handleDeleteEntry}
            />
          )}

          {activeTab === 'reports' && (
            <ReportsView
              report={report}
              loading={loadingReport}
              periodDays={reportDays}
              currency={currency}
              onChangePeriod={setReportDays}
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
