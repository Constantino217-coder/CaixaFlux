import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Download,
  Lock,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {
  CurrencyCode,
  Customer,
  Product,
  StockForecastItem,
  StockMovement,
} from '../shared/types';
import {
  MOVEMENT_TYPE_LABELS,
  PRODUCT_CATEGORIES,
  exportToCsv,
  formatDateTime,
  formatMoney,
} from '../shared/types';

interface InventoryViewProps {
  products: Product[];
  movements: StockMovement[];
  customers: Customer[];
  loading: boolean;
  currency: CurrencyCode;
  onCreateProduct: (payload: {
    sku: string;
    name: string;
    category: string;
    unit: string;
    costPrice: number;
    salePrice: number;
    stockQuantity: number;
    minStock: number;
  }) => Promise<void>;
  onUpdateProduct: (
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
  ) => Promise<void>;
  onDeleteProduct: (id: number) => Promise<void>;
  onAdjustStock: (
    id: number,
    payload: {
      type: 'entrada' | 'saida' | 'ajuste';
      quantity: number;
      reason: string;
      unitCost?: number;
      recordExpense?: boolean;
    },
  ) => Promise<void>;
  onCreateCustomer: (payload: {
    name: string;
    phone?: string;
    email?: string;
    document?: string;
  }) => Promise<Customer>;
  onDeleteCustomer: (id: number) => Promise<void>;
  isProPlan: boolean;
  forecastItems: StockForecastItem[];
  loadingForecast: boolean;
  onUpgradeClick: () => void;
  onOpenForecast?: () => void;
}

export function InventoryView({
  products,
  movements,
  customers,
  loading,
  currency,
  onCreateProduct,
  onUpdateProduct,
  onDeleteProduct,
  onAdjustStock,
  onCreateCustomer,
  onDeleteCustomer,
  isProPlan,
  forecastItems,
  loadingForecast,
  onUpgradeClick,
  onOpenForecast,
}: InventoryViewProps) {
  const [subTab, setSubTab] = useState<'produtos' | 'movimentacoes' | 'previsao' | 'clientes'>('produtos');
  const [search, setSearch] = useState('');
  const [stockFilter, setStockFilter] = useState<'todos' | 'baixo' | 'esgotado'>('todos');
  const [categoryFilter, setCategoryFilter] = useState('Todas');

  // Product modal state
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState(PRODUCT_CATEGORIES[0]);
  const [unit, setUnit] = useState('un');
  const [costPrice, setCostPrice] = useState('');
  const [salePrice, setSalePrice] = useState('');
  const [stockQuantity, setStockQuantity] = useState('0');
  const [minStock, setMinStock] = useState('5');
  const [savingProduct, setSavingProduct] = useState(false);

  // Stock movement modal state
  const [movementProduct, setMovementProduct] = useState<Product | null>(null);
  const [movType, setMovType] = useState<'entrada' | 'saida' | 'ajuste'>('entrada');
  const [movQty, setMovQty] = useState('');
  const [movReason, setMovReason] = useState('');
  const [movUnitCost, setMovUnitCost] = useState('');
  const [movRecordExpense, setMovRecordExpense] = useState(true);
  const [savingMovement, setSavingMovement] = useState(false);

  // Delete product confirm
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);

  // Customer form
  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [custName, setCustName] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [custEmail, setCustEmail] = useState('');
  const [custDoc, setCustDoc] = useState('');
  const [savingCustomer, setSavingCustomer] = useState(false);

  const [error, setError] = useState<string | null>(null);

  const categories = useMemo(() => {
    const set = new Set<string>(products.map((p) => p.category));
    return ['Todas', ...Array.from(set).sort()];
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'Todas' && p.category !== categoryFilter) return false;
      if (stockFilter === 'baixo' && !(p.stockQuantity > 0 && p.stockQuantity <= p.minStock)) return false;
      if (stockFilter === 'esgotado' && p.stockQuantity !== 0) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [products, search, stockFilter, categoryFilter]);

  const summary = useMemo(() => {
    const totalUnits = products.reduce((sum, p) => sum + p.stockQuantity, 0);
    const totalCost = products.reduce((sum, p) => sum + p.stockQuantity * p.costPrice, 0);
    const totalRetail = products.reduce((sum, p) => sum + p.stockQuantity * p.salePrice, 0);
    const lowCount = products.filter((p) => p.stockQuantity <= p.minStock).length;
    return { count: products.length, totalUnits, totalCost, totalRetail, lowCount };
  }, [products]);

  const openNewProduct = () => {
    setError(null);
    setEditingProduct(null);
    const nextNum = String(products.length + 1).padStart(3, '0');
    setSku(`PRD-${nextNum}`);
    setName('');
    setCategory(PRODUCT_CATEGORIES[0]);
    setUnit('un');
    setCostPrice('');
    setSalePrice('');
    setStockQuantity('0');
    setMinStock('5');
    setProductModalOpen(true);
  };

  const openEditProduct = (p: Product) => {
    setError(null);
    setEditingProduct(p);
    setSku(p.sku);
    setName(p.name);
    setCategory(p.category);
    setUnit(p.unit);
    setCostPrice(String(p.costPrice));
    setSalePrice(String(p.salePrice));
    setStockQuantity(String(p.stockQuantity));
    setMinStock(String(p.minStock));
    setProductModalOpen(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsedCost = Number(costPrice.replace(',', '.'));
    const parsedSale = Number(salePrice.replace(',', '.'));
    if (Number.isNaN(parsedCost) || parsedCost < 0 || Number.isNaN(parsedSale) || parsedSale < 0) {
      setError('Informe preços válidos.');
      return;
    }
    setSavingProduct(true);
    try {
      if (editingProduct) {
        await onUpdateProduct(editingProduct.id, {
          sku,
          name,
          category,
          unit,
          costPrice: parsedCost,
          salePrice: parsedSale,
          minStock: Math.max(0, Number(minStock) || 0),
          active: true,
        });
      } else {
        await onCreateProduct({
          sku,
          name,
          category,
          unit,
          costPrice: parsedCost,
          salePrice: parsedSale,
          stockQuantity: Math.max(0, Number(stockQuantity) || 0),
          minStock: Math.max(0, Number(minStock) || 0),
        });
      }
      setProductModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar produto.');
    } finally {
      setSavingProduct(false);
    }
  };

  const openMovementModal = (p: Product) => {
    setError(null);
    setMovementProduct(p);
    setMovType('entrada');
    setMovQty('');
    setMovReason('');
    setMovUnitCost(String(p.costPrice));
    setMovRecordExpense(true);
  };

  const handleSaveMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!movementProduct) return;
    setError(null);
    const qty = Number(movQty);
    if (Number.isNaN(qty) || qty < 0) {
      setError('Informe uma quantidade válida.');
      return;
    }
    setSavingMovement(true);
    try {
      await onAdjustStock(movementProduct.id, {
        type: movType,
        quantity: qty,
        reason:
          movReason.trim() ||
          (movType === 'entrada'
            ? 'Reposição de estoque'
            : movType === 'saida'
            ? 'Saída manual'
            : 'Ajuste de inventário'),
        unitCost: movType === 'entrada' ? Number(movUnitCost.replace(',', '.')) || movementProduct.costPrice : undefined,
        recordExpense: movType === 'entrada' ? movRecordExpense : false,
      });
      setMovementProduct(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao movimentar estoque.');
    } finally {
      setSavingMovement(false);
    }
  };

  const handleSaveCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavingCustomer(true);
    try {
      await onCreateCustomer({
        name: custName.trim(),
        phone: custPhone.trim() || undefined,
        email: custEmail.trim() || undefined,
        document: custDoc.trim() || undefined,
      });
      setCustName('');
      setCustPhone('');
      setCustEmail('');
      setCustDoc('');
      setCustomerModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao cadastrar cliente.');
    } finally {
      setSavingCustomer(false);
    }
  };

  const handleExportInventory = () => {
    exportToCsv(
      `estoque-${new Date().toISOString().slice(0, 10)}.csv`,
      ['SKU', 'Produto', 'Categoria', 'Unidade', 'Custo Unit.', 'Preço Venda', 'Margem %', 'Estoque Atual', 'Estoque Mín.', 'Valor Total (Custo)'],
      filteredProducts.map((p) => {
        const margin = p.salePrice > 0 ? ((p.salePrice - p.costPrice) / p.salePrice) * 100 : 0;
        return [
          p.sku,
          p.name,
          p.category,
          p.unit,
          p.costPrice.toFixed(2).replace('.', ','),
          p.salePrice.toFixed(2).replace('.', ','),
          margin.toFixed(1).replace('.', ','),
          p.stockQuantity,
          p.minStock,
          (p.stockQuantity * p.costPrice).toFixed(2).replace('.', ','),
        ];
      }),
    );
  };

  return (
    <div className="space-y-5">
      {/* Sub-navigation + summary */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          {([
            ['produtos', 'Produtos'],
            ['movimentacoes', 'Movimentações'],
            ['previsao', 'Previsão de Ruptura'],
            ['clientes', 'Clientes'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setSubTab(key);
                if (key === 'previsao' && isProPlan && onOpenForecast) {
                  onOpenForecast();
                }
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                subTab === key
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-slate-600 hover:text-[#0F172A]'
              }`}
            >
              <span>{label}</span>
              {key === 'previsao' && !isProPlan && (
                <Lock className="w-3 h-3 text-slate-400" />
              )}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {subTab === 'produtos' && (
            <>
              <button
                type="button"
                onClick={handleExportInventory}
                disabled={filteredProducts.length === 0}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#0F172A] bg-white border border-[#D0D5DD] hover:bg-slate-50 disabled:opacity-50 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Exportar CSV</span>
              </button>
              <button
                type="button"
                onClick={openNewProduct}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#0F172A] hover:bg-[#1E293B] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Novo Produto</span>
              </button>
            </>
          )}
          {subTab === 'previsao' && isProPlan && (
            <button
              type="button"
              onClick={() => {
                const restock = forecastItems.filter((f) => f.suggestedRestockQty > 0);
                exportToCsv(
                  `lista-reposicao-${new Date().toISOString().slice(0, 10)}.csv`,
                  ['SKU', 'Produto', 'Estoque Atual', 'Vendas (30d)', 'Média/dia', 'Dias de Cobertura', 'Sugestão Reposição', 'Custo Estimado'],
                  restock.map((f) => [
                    f.sku,
                    f.name,
                    f.stockQuantity,
                    f.soldLast30Days,
                    f.avgDailySales.toFixed(2).replace('.', ','),
                    f.daysOfCover ?? '—',
                    f.suggestedRestockQty,
                    f.estimatedRestockCost.toFixed(2).replace('.', ','),
                  ]),
                );
              }}
              disabled={forecastItems.filter((f) => f.suggestedRestockQty > 0).length === 0}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#0F172A] bg-white border border-[#D0D5DD] hover:bg-slate-50 disabled:opacity-50 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Exportar reposição CSV</span>
            </button>
          )}
          {subTab === 'clientes' && (
            <button
              type="button"
              onClick={() => {
                setError(null);
                setCustomerModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#0F172A] hover:bg-[#1E293B] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Novo Cliente</span>
            </button>
          )}
        </div>
      </div>

      {subTab === 'produtos' && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-[#E4E7EC] rounded-lg px-5 py-4">
              <div className="text-xs font-medium text-slate-500">Produtos cadastrados</div>
              <div className="mt-1 font-mono text-xl font-semibold text-[#0F172A] tabular-nums">
                {summary.count}
              </div>
            </div>
            <div className="bg-white border border-[#E4E7EC] rounded-lg px-5 py-4">
              <div className="text-xs font-medium text-slate-500">Unidades em estoque</div>
              <div className="mt-1 font-mono text-xl font-semibold text-[#0F172A] tabular-nums">
                {summary.totalUnits}
              </div>
            </div>
            <div className="bg-white border border-[#E4E7EC] rounded-lg px-5 py-4">
              <div className="text-xs font-medium text-slate-500">Capital imobilizado (custo)</div>
              <div className="mt-1 font-mono text-xl font-semibold text-[#0F172A] tabular-nums">
                {formatMoney(summary.totalCost, currency)}
              </div>
            </div>
            <div className="bg-white border border-[#E4E7EC] rounded-lg px-5 py-4">
              <div className="text-xs font-medium text-slate-500">Potencial de venda</div>
              <div className="mt-1 font-mono text-xl font-semibold text-emerald-700 tabular-nums">
                {formatMoney(summary.totalRetail, currency)}
              </div>
            </div>
          </div>

          {/* Search & filter bar */}
          <div className="bg-white border border-[#E4E7EC] rounded-lg p-4 flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por nome, SKU ou categoria..."
                className="w-full pl-9 pr-3 py-2 text-sm border border-[#D0D5DD] rounded-lg focus:outline-none focus:border-[#0F172A]"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-2 text-xs font-medium bg-white border border-[#D0D5DD] rounded-lg"
            >
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c === 'Todas' ? 'Todas as categorias' : c}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {([
                ['todos', 'Todos'],
                ['baixo', 'Estoque baixo'],
                ['esgotado', 'Esgotados'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStockFilter(key)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                    stockFilter === key
                      ? 'bg-white text-[#0F172A] shadow-xs'
                      : 'text-slate-600 hover:text-[#0F172A]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white border border-[#E4E7EC] rounded-lg overflow-hidden">
            {loading && products.length === 0 ? (
              <div className="p-8 space-y-3">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-10 bg-slate-100 rounded animate-pulse" />
                ))}
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="p-10 text-center">
                <p className="text-sm font-medium text-[#0F172A]">Nenhum produto encontrado</p>
                <p className="text-xs text-slate-500 mt-1">
                  Cadastre um novo produto para controlar preços, margem e estoque.
                </p>
                <button
                  type="button"
                  onClick={openNewProduct}
                  className="mt-4 px-4 py-2 text-xs font-medium text-white bg-[#0F172A] rounded-lg cursor-pointer"
                >
                  Cadastrar produto
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-[#F8F9FB] text-left text-xs font-medium text-slate-500 border-b border-[#E4E7EC]">
                      <th className="py-2.5 px-5">SKU</th>
                      <th className="py-2.5 px-4">Produto</th>
                      <th className="py-2.5 px-4 text-right">Custo</th>
                      <th className="py-2.5 px-4 text-right">Venda</th>
                      <th className="py-2.5 px-4 text-right">Margem</th>
                      <th className="py-2.5 px-4 text-right">Estoque</th>
                      <th className="py-2.5 px-4">Situação</th>
                      <th className="py-2.5 px-5 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {filteredProducts.map((p) => {
                      const margin =
                        p.salePrice > 0 ? ((p.salePrice - p.costPrice) / p.salePrice) * 100 : 0;
                      const status =
                        p.stockQuantity === 0
                          ? 'Esgotado'
                          : p.stockQuantity <= p.minStock
                          ? 'Baixo'
                          : 'Normal';
                      return (
                        <tr key={p.id} className="hover:bg-[#F8F9FB] transition-colors">
                          <td className="py-2.5 px-5 font-mono text-xs text-slate-600">
                            {p.sku}
                          </td>
                          <td className="py-2.5 px-4">
                            <div className="font-medium text-[#0F172A]">{p.name}</div>
                            <div className="text-xs text-slate-500">
                              {p.category} · Mín. {p.minStock} {p.unit}
                            </div>
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono text-xs text-slate-600 tabular-nums">
                            {formatMoney(p.costPrice, currency)}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono font-medium text-[#0F172A] tabular-nums">
                            {formatMoney(p.salePrice, currency)}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono text-xs text-slate-700 tabular-nums">
                            {margin.toFixed(1)}%
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono font-semibold text-[#0F172A] tabular-nums">
                            {p.stockQuantity} {p.unit}
                          </td>
                          <td className="py-2.5 px-4 text-xs font-medium whitespace-nowrap">
                            <span
                              className={
                                status === 'Esgotado'
                                  ? 'text-red-700'
                                  : status === 'Baixo'
                                  ? 'text-amber-700'
                                  : 'text-emerald-700'
                              }
                            >
                              {status}
                            </span>
                          </td>
                          <td className="py-2.5 px-5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openMovementModal(p)}
                                title="Movimentar estoque"
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#0F172A] border border-[#D0D5DD] hover:bg-slate-50 rounded cursor-pointer"
                              >
                                <ArrowLeftRight className="w-3.5 h-3.5" />
                                <span>Ajustar</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditProduct(p)}
                                title="Editar produto"
                                className="p-1.5 text-slate-500 hover:text-[#0F172A] hover:bg-slate-100 rounded cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(p)}
                                title="Excluir produto"
                                className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {subTab === 'movimentacoes' && (
        <div className="bg-white border border-[#E4E7EC] rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E4E7EC]">
            <h3 className="font-display text-base font-semibold text-[#0F172A]">
              Histórico de movimentações
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Todas as entradas, saídas, ajustes manuais, vendas e estornos registrados
            </p>
          </div>
          {movements.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Nenhuma movimentação registrada ainda.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-[#F8F9FB] text-left text-xs font-medium text-slate-500 border-b border-[#E4E7EC]">
                    <th className="py-2.5 px-5">Data</th>
                    <th className="py-2.5 px-4">Produto</th>
                    <th className="py-2.5 px-4">Tipo</th>
                    <th className="py-2.5 px-4 text-right">Anterior</th>
                    <th className="py-2.5 px-4 text-right">Variação</th>
                    <th className="py-2.5 px-4 text-right">Novo</th>
                    <th className="py-2.5 px-5">Motivo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {movements.map((m) => (
                    <tr key={m.id} className="hover:bg-[#F8F9FB]">
                      <td className="py-2.5 px-5 font-mono text-xs text-slate-500 whitespace-nowrap">
                        {formatDateTime(m.createdAt)}
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="font-medium text-[#0F172A]">{m.productName}</div>
                        <div className="text-xs font-mono text-slate-500">{m.productSku}</div>
                      </td>
                      <td className="py-2.5 px-4 text-xs font-medium text-slate-700">
                        {MOVEMENT_TYPE_LABELS[m.type]}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-xs text-slate-500 tabular-nums">
                        {m.previousStock}
                      </td>
                      <td
                        className={`py-2.5 px-4 text-right font-mono text-xs font-semibold tabular-nums ${
                          m.quantityDelta > 0
                            ? 'text-emerald-700'
                            : m.quantityDelta < 0
                            ? 'text-red-700'
                            : 'text-slate-600'
                        }`}
                      >
                        {m.quantityDelta > 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-xs font-medium text-[#0F172A] tabular-nums">
                        {m.newStock}
                      </td>
                      <td className="py-2.5 px-5 text-xs text-slate-600">{m.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {subTab === 'previsao' &&
        (!isProPlan ? (
          <div className="bg-white border border-[#E4E7EC] rounded-xl p-10 max-w-xl">
            <div className="flex items-center gap-2 text-amber-700 text-xs font-semibold">
              <Lock className="w-4 h-4" />
              <span>Recurso do plano Profissional</span>
            </div>
            <h3 className="mt-2 font-display text-xl font-semibold text-[#0F172A]">
              Previsão de Ruptura de Estoque
            </h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Calcule automaticamente quantos dias de estoque restam para cada produto com base na
              média real de vendas dos últimos 30 dias e exporte a lista sugerida de reposição.
            </p>
            <button
              type="button"
              onClick={onUpgradeClick}
              className="mt-5 px-4 py-2 text-xs font-medium text-white bg-[#0F172A] hover:bg-[#1E293B] rounded-lg cursor-pointer"
            >
              Atualizar para Profissional
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-[#E4E7EC] rounded-lg px-5 py-4">
                <div className="text-xs font-medium text-slate-500">Esgotados</div>
                <div className="mt-1 font-mono text-xl font-semibold text-red-700 tabular-nums">
                  {forecastItems.filter((f) => f.riskLevel === 'esgotado').length}
                </div>
              </div>
              <div className="bg-white border border-[#E4E7EC] rounded-lg px-5 py-4">
                <div className="text-xs font-medium text-slate-500">Risco crítico (≤ 7 dias)</div>
                <div className="mt-1 font-mono text-xl font-semibold text-amber-700 tabular-nums">
                  {forecastItems.filter((f) => f.riskLevel === 'critico').length}
                </div>
              </div>
              <div className="bg-white border border-[#E4E7EC] rounded-lg px-5 py-4">
                <div className="text-xs font-medium text-slate-500">Itens p/ repor</div>
                <div className="mt-1 font-mono text-xl font-semibold text-[#0F172A] tabular-nums">
                  {forecastItems.filter((f) => f.suggestedRestockQty > 0).length}
                </div>
              </div>
              <div className="bg-white border border-[#E4E7EC] rounded-lg px-5 py-4">
                <div className="text-xs font-medium text-slate-500">Investimento sugerido</div>
                <div className="mt-1 font-mono text-xl font-semibold text-[#0F172A] tabular-nums">
                  {formatMoney(
                    forecastItems.reduce((s, f) => s + f.estimatedRestockCost, 0),
                    currency,
                  )}
                </div>
              </div>
            </div>

            <div className="bg-white border border-[#E4E7EC] rounded-lg overflow-hidden">
              <div className="px-5 py-4 border-b border-[#E4E7EC]">
                <h3 className="font-display text-base font-semibold text-[#0F172A]">
                  Cobertura de estoque (base: vendas dos últimos 30 dias)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Sugestão de compra calculada para manter 30 dias de cobertura ou atingir o estoque mínimo.
                </p>
              </div>
              {loadingForecast && forecastItems.length === 0 ? (
                <div className="p-8 space-y-3">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="h-10 bg-slate-100 rounded animate-pulse" />
                  ))}
                </div>
              ) : forecastItems.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-500">
                  Cadastre produtos e registe vendas para gerar a previsão de ruptura.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-[#F8F9FB] text-left text-xs font-medium text-slate-500 border-b border-[#E4E7EC]">
                        <th className="py-2.5 px-5">Produto</th>
                        <th className="py-2.5 px-4 text-right">Atual</th>
                        <th className="py-2.5 px-4 text-right">Vendas (30d)</th>
                        <th className="py-2.5 px-4 text-right">Cobertura</th>
                        <th className="py-2.5 px-4">Risco</th>
                        <th className="py-2.5 px-4 text-right">Sugestão Compra</th>
                        <th className="py-2.5 px-5 text-right">Custo Est.</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1F5F9]">
                      {forecastItems.map((f) => {
                        const riskLabel =
                          f.riskLevel === 'esgotado'
                            ? 'Esgotado'
                            : f.riskLevel === 'critico'
                            ? 'Crítico'
                            : f.riskLevel === 'atencao'
                            ? 'Atenção'
                            : f.riskLevel === 'saudavel'
                            ? 'Saudável'
                            : 'Sem giro';
                        const riskClass =
                          f.riskLevel === 'esgotado'
                            ? 'text-red-700'
                            : f.riskLevel === 'critico' || f.riskLevel === 'atencao'
                            ? 'text-amber-700'
                            : f.riskLevel === 'saudavel'
                            ? 'text-emerald-700'
                            : 'text-slate-500';
                        return (
                          <tr key={f.productId} className="hover:bg-[#F8F9FB]">
                            <td className="py-2.5 px-5">
                              <div className="font-medium text-[#0F172A]">{f.name}</div>
                              <div className="text-xs font-mono text-slate-500">{f.sku}</div>
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums text-[#0F172A]">
                              {f.stockQuantity} {f.unit}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums text-slate-600">
                              {f.soldLast30Days} ({f.avgDailySales.toFixed(1)}/d)
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono text-xs font-semibold tabular-nums text-[#0F172A]">
                              {f.daysOfCover === null ? '—' : `${f.daysOfCover} dia(s)`}
                            </td>
                            <td className={`py-2.5 px-4 text-xs font-medium whitespace-nowrap ${riskClass}`}>
                              {riskLabel}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono text-xs font-medium tabular-nums text-[#0F172A]">
                              {f.suggestedRestockQty > 0 ? `+${f.suggestedRestockQty} ${f.unit}` : '—'}
                            </td>
                            <td className="py-2.5 px-5 text-right font-mono text-xs tabular-nums text-slate-700">
                              {f.estimatedRestockCost > 0
                                ? formatMoney(f.estimatedRestockCost, currency)
                                : '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        ))}

      {subTab === 'clientes' && (
        <div className="bg-white border border-[#E4E7EC] rounded-lg overflow-hidden">
          {customers.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-medium text-[#0F172A]">Nenhum cliente cadastrado</p>
              <p className="text-xs text-slate-500 mt-1">
                Cadastre clientes para vinculá-los rapidamente às vendas.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-[#F8F9FB] text-left text-xs font-medium text-slate-500 border-b border-[#E4E7EC]">
                    <th className="py-2.5 px-5">Nome</th>
                    <th className="py-2.5 px-4">Telefone</th>
                    <th className="py-2.5 px-4">E-mail</th>
                    <th className="py-2.5 px-4">Documento</th>
                    <th className="py-2.5 px-5 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {customers.map((c) => (
                    <tr key={c.id} className="hover:bg-[#F8F9FB]">
                      <td className="py-2.5 px-5 font-medium text-[#0F172A]">{c.name}</td>
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-600">
                        {c.phone || '—'}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-600">{c.email || '—'}</td>
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-600">
                        {c.document || '—'}
                      </td>
                      <td className="py-2.5 px-5 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteCustomer(c.id)}
                          aria-label="Excluir cliente"
                          className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Product Create/Edit Modal */}
      {productModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveProduct}
            className="w-full max-w-lg bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E4E7EC]">
              <h3 className="font-display text-lg font-semibold text-[#0F172A]">
                {editingProduct ? 'Editar produto' : 'Novo produto'}
              </h3>
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Código SKU</label>
                <input
                  type="text"
                  required
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-[#D0D5DD] rounded-lg"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">Nome do produto</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex.: Camiseta Básica Algodão"
                  className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Categoria</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-lg"
                >
                  {PRODUCT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Unidade</label>
                <select
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-lg"
                >
                  <option value="un">Unidade (un)</option>
                  <option value="kg">Quilo (kg)</option>
                  <option value="cx">Caixa (cx)</option>
                  <option value="pct">Pacote (pct)</option>
                  <option value="lt">Litro (lt)</option>
                  <option value="mt">Metro (mt)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Preço de custo ({currency})
                </label>
                <input
                  type="number"
                  required
                  min="0"
                  step="0.01"
                  value={costPrice}
                  onChange={(e) => setCostPrice(e.target.value)}
                  placeholder="0,00"
                  className="w-full px-3 py-2 text-sm font-mono border border-[#D0D5DD] rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Preço de venda ({currency})
                </label>
                <input
                  type="number"
                  required
                  min="0"
                  step="0.01"
                  value={salePrice}
                  onChange={(e) => setSalePrice(e.target.value)}
                  placeholder="0,00"
                  className="w-full px-3 py-2 text-sm font-mono border border-[#D0D5DD] rounded-lg tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {!editingProduct && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Estoque inicial
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={stockQuantity}
                    onChange={(e) => setStockQuantity(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#D0D5DD] rounded-lg tabular-nums"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Estoque mínimo (alerta)
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={minStock}
                  onChange={(e) => setMinStock(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-[#D0D5DD] rounded-lg tabular-nums"
                />
              </div>
            </div>

            {error && (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {error}
              </p>
            )}

            <div className="pt-3 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="px-4 py-2 text-xs font-medium text-slate-700 border border-[#D0D5DD] hover:bg-slate-50 rounded-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={savingProduct}
                className="px-4 py-2 text-xs font-medium text-white bg-[#0F172A] hover:bg-[#1E293B] disabled:opacity-60 rounded-lg cursor-pointer"
              >
                {savingProduct ? 'Salvando...' : editingProduct ? 'Salvar alterações' : 'Cadastrar produto'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Stock Movement Modal */}
      {movementProduct && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveMovement}
            className="w-full max-w-md bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-4"
          >
            <div className="flex items-start justify-between pb-3 border-b border-[#E4E7EC]">
              <div>
                <h3 className="font-display text-lg font-semibold text-[#0F172A]">
                  Movimentar estoque
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {movementProduct.name} · Atual: <span className="font-mono font-medium">{movementProduct.stockQuantity} {movementProduct.unit}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMovementProduct(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {([
                ['entrada', 'Entrada'],
                ['saida', 'Saída'],
                ['ajuste', 'Definir saldo'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setMovType(key)}
                  className={`flex-1 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                    movType === key
                      ? 'bg-white text-[#0F172A] shadow-xs'
                      : 'text-slate-600 hover:text-[#0F172A]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {movType === 'ajuste'
                  ? `Novo saldo total (${movementProduct.unit})`
                  : `Quantidade (${movementProduct.unit})`}
              </label>
              <input
                type="number"
                required
                min={movType === 'ajuste' ? 0 : 1}
                step="1"
                value={movQty}
                onChange={(e) => setMovQty(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-[#D0D5DD] rounded-lg tabular-nums"
              />
            </div>

            {movType === 'entrada' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Custo unitário da compra ({currency})
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={movUnitCost}
                    onChange={(e) => setMovUnitCost(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#D0D5DD] rounded-lg tabular-nums"
                  />
                </div>
                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={movRecordExpense}
                    onChange={(e) => setMovRecordExpense(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <span>Lançar automaticamente como despesa (Fornecedores) no Financeiro</span>
                </label>
              </>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Motivo</label>
              <input
                type="text"
                value={movReason}
                onChange={(e) => setMovReason(e.target.value)}
                placeholder={
                  movType === 'entrada'
                    ? 'Ex.: NF 1042 — Reposição'
                    : movType === 'saida'
                    ? 'Ex.: Avaria, perda, uso interno'
                    : 'Ex.: Contagem física mensal'
                }
                className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-lg"
              />
            </div>

            {error && (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {error}
              </p>
            )}

            <div className="pt-3 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setMovementProduct(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 border border-[#D0D5DD] rounded-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={savingMovement}
                className="px-4 py-2 text-xs font-medium text-white bg-[#0F172A] hover:bg-[#1E293B] disabled:opacity-60 rounded-lg cursor-pointer"
              >
                {savingMovement ? 'Confirmando...' : 'Confirmar movimentação'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Product Confirm */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border border-[#E4E7EC] rounded-xl p-6">
            <h3 className="font-display text-lg font-semibold text-[#0F172A]">
              Excluir "{deleteTarget.name}"?
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              O produto e seu histórico de movimentações serão removidos. Vendas já realizadas
              permanecerão registradas normalmente.
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 border border-[#D0D5DD] rounded-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onDeleteProduct(deleteTarget.id);
                  setDeleteTarget(null);
                }}
                className="px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-lg cursor-pointer"
              >
                Excluir
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Customer Modal */}
      {customerModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveCustomer}
            className="w-full max-w-md bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E4E7EC]">
              <h3 className="font-display text-lg font-semibold text-[#0F172A]">Novo cliente</h3>
              <button
                type="button"
                onClick={() => setCustomerModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Nome / Razão social</label>
              <input
                type="text"
                required
                value={custName}
                onChange={(e) => setCustName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-lg"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Telefone</label>
                <input
                  type="text"
                  value={custPhone}
                  onChange={(e) => setCustPhone(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">CPF / CNPJ / NIF</label>
                <input
                  type="text"
                  value={custDoc}
                  onChange={(e) => setCustDoc(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-[#D0D5DD] rounded-lg"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">E-mail</label>
              <input
                type="email"
                value={custEmail}
                onChange={(e) => setCustEmail(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-lg"
              />
            </div>
            {error && (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {error}
              </p>
            )}
            <div className="pt-2 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setCustomerModalOpen(false)}
                className="px-4 py-2 text-xs font-medium text-slate-700 border border-[#D0D5DD] rounded-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={savingCustomer}
                className="px-4 py-2 text-xs font-medium text-white bg-[#0F172A] rounded-lg cursor-pointer"
              >
                {savingCustomer ? 'Salvando...' : 'Salvar cliente'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
