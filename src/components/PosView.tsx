import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Minus,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Trash2,
  UserPlus,
  WifiOff,
} from 'lucide-react';
import type {
  CurrencyCode,
  Customer,
  ExchangeRate,
  OfflineSaleQueueItem,
  PaymentMethod,
  Product,
  Sale,
} from '../shared/types';
import {
  PAYMENT_METHOD_LABELS,
  formatDateTime,
  formatMoney,
} from '../shared/types';

interface PosViewProps {
  products: Product[];
  customers: Customer[];
  currency: CurrencyCode;
  onCreateSale: (payload: {
    customerId?: number | null;
    customerName?: string;
    paymentMethod: PaymentMethod;
    discount: number;
    notes?: string;
    clientSaleId?: string;
    items: Array<{ productId: number; quantity: number; unitPrice: number }>;
  }) => Promise<Sale | { queued: true; item: OfflineSaleQueueItem }>;
  onCreateCustomer: (payload: { name: string; phone?: string; email?: string }) => Promise<Customer>;
  onNavigateInventory: () => void;
  isProPlan: boolean;
  exchangeRate: ExchangeRate | null;
  isOnline: boolean;
  offlineQueueCount: number;
  syncingOffline: boolean;
  onSyncOffline: () => Promise<void>;
}

interface CartLine {
  product: Product;
  quantity: number;
  unitPrice: number;
}

export function PosView({
  products,
  customers,
  currency,
  onCreateSale,
  onCreateCustomer,
  onNavigateInventory,
  isProPlan,
  exchangeRate,
  isOnline,
  offlineQueueCount,
  syncingOffline,
  onSyncOffline,
}: PosViewProps) {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Todas');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [customerId, setCustomerId] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('multicaixa');
  const [discountInput, setDiscountInput] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastSale, setLastSale] = useState<Sale | null>(null);
  const [lastQueuedSale, setLastQueuedSale] = useState<OfflineSaleQueueItem | null>(null);

  // Quick customer form
  const [showNewCustomer, setShowNewCustomer] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState('');
  const [newCustomerPhone, setNewCustomerPhone] = useState('');
  const [creatingCustomer, setCreatingCustomer] = useState(false);

  const activeProducts = useMemo(
    () => products.filter((p) => p.active),
    [products],
  );

  const categories = useMemo(() => {
    const set = new Set<string>();
    activeProducts.forEach((p) => set.add(p.category));
    return ['Todas', ...Array.from(set).sort()];
  }, [activeProducts]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeProducts.filter((p) => {
      const matchCat = selectedCategory === 'Todas' || p.category === selectedCategory;
      const matchQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      return matchCat && matchQuery;
    });
  }, [activeProducts, search, selectedCategory]);

  const addToCart = (product: Product) => {
    setError(null);
    if (product.stockQuantity <= 0) {
      setError(`"${product.name}" está sem estoque disponível.`);
      return;
    }
    setCart((prev) => {
      const existing = prev.find((l) => l.product.id === product.id);
      if (existing) {
        if (existing.quantity >= product.stockQuantity) {
          setError(`Limite de estoque atingido para "${product.name}" (${product.stockQuantity} ${product.unit}).`);
          return prev;
        }
        return prev.map((l) =>
          l.product.id === product.id ? { ...l, quantity: l.quantity + 1 } : l,
        );
      }
      return [...prev, { product, quantity: 1, unitPrice: product.salePrice }];
    });
  };

  const updateLineQty = (productId: number, delta: number) => {
    setError(null);
    setCart((prev) =>
      prev
        .map((l) => {
          if (l.product.id !== productId) return l;
          const next = l.quantity + delta;
          if (next > l.product.stockQuantity) {
            setError(`Estoque máximo: ${l.product.stockQuantity} ${l.product.unit}.`);
            return l;
          }
          return { ...l, quantity: next };
        })
        .filter((l) => l.quantity > 0),
    );
  };

  const removeLine = (productId: number) => {
    setCart((prev) => prev.filter((l) => l.product.id !== productId));
  };

  const subtotal = cart.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0);
  const parsedDiscount = Math.max(0, Number(discountInput.replace(',', '.')) || 0);
  const discount = Math.min(parsedDiscount, subtotal);
  const total = Math.max(0, subtotal - discount);

  const handleQuickCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustomerName.trim()) return;
    setCreatingCustomer(true);
    try {
      const created = await onCreateCustomer({
        name: newCustomerName.trim(),
        phone: newCustomerPhone.trim() || undefined,
      });
      setCustomerId(String(created.id));
      setNewCustomerName('');
      setNewCustomerPhone('');
      setShowNewCustomer(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao cadastrar cliente.');
    } finally {
      setCreatingCustomer(false);
    }
  };

  const handleFinishSale = async () => {
    if (cart.length === 0) {
      setError('Adicione pelo menos um produto antes de finalizar a venda.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const chosenCustomer = customerId
        ? customers.find((c) => String(c.id) === customerId)
        : undefined;
      const result = await onCreateSale({
        customerId: chosenCustomer?.id ?? null,
        customerName: chosenCustomer?.name ?? 'Cliente Balcão',
        paymentMethod,
        discount,
        notes: notes.trim() || undefined,
        clientSaleId: isProPlan ? `pos-${Date.now()}-${Math.random().toString(36).slice(2, 8)}` : undefined,
        items: cart.map((l) => ({
          productId: l.product.id,
          quantity: l.quantity,
          unitPrice: l.unitPrice,
        })),
      });
      if ('queued' in result) {
        setLastQueuedSale(result.item);
        setLastSale(null);
      } else {
        setLastSale(result);
        setLastQueuedSale(null);
      }
      setCart([]);
      setDiscountInput('');
      setNotes('');
      setCustomerId('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao finalizar venda.');
    } finally {
      setSubmitting(false);
    }
  };

  if (lastQueuedSale) {
    return (
      <div className="max-w-lg mx-auto bg-white border border-[#E4E7EC] rounded-xl p-8">
        <div className="flex items-center gap-3 pb-5 border-b border-[#E4E7EC]">
          <WifiOff className="w-6 h-6 text-amber-700 shrink-0" strokeWidth={1.75} />
          <div>
            <h2 className="font-display text-lg font-semibold text-[#0F172A]">
              Venda guardada localmente
            </h2>
            <p className="text-xs text-slate-500">
              Será sincronizada automaticamente com o servidor assim que a ligação voltar.
            </p>
          </div>
        </div>
        <div className="py-5 space-y-2 text-sm border-b border-[#E4E7EC]">
          <div className="flex justify-between">
            <span className="text-slate-500">Cliente</span>
            <span className="font-medium text-[#0F172A]">{lastQueuedSale.customerName}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Pagamento</span>
            <span className="text-slate-800">{PAYMENT_METHOD_LABELS[lastQueuedSale.paymentMethod]}</span>
          </div>
          <div className="flex justify-between font-semibold text-[#0F172A] pt-2 border-t border-[#F1F5F9]">
            <span>Total</span>
            <span className="font-mono tabular-nums">{formatMoney(lastQueuedSale.total, currency)}</span>
          </div>
        </div>
        <div className="mt-6 flex items-center gap-3">
          <button
            type="button"
            onClick={() => setLastQueuedSale(null)}
            className="flex-1 px-4 py-2.5 text-sm font-medium text-white bg-[#0F172A] hover:bg-[#1E293B] rounded-lg cursor-pointer"
          >
            Nova venda
          </button>
        </div>
      </div>
    );
  }

  if (lastSale) {
    return (
      <div className="max-w-lg mx-auto bg-white border border-[#E4E7EC] rounded-xl p-8">
        <div className="flex items-center gap-3 pb-5 border-b border-[#E4E7EC]">
          <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0" strokeWidth={1.75} />
          <div>
            <h2 className="font-display text-lg font-semibold text-[#0F172A]">
              Venda {lastSale.saleNumber} concluída
            </h2>
            <p className="text-xs text-slate-500">
              {formatDateTime(lastSale.saleDate)} · Estoque e financeiro atualizados
            </p>
          </div>
        </div>

        <div className="py-5 space-y-2 text-sm border-b border-[#E4E7EC]">
          <div className="flex justify-between">
            <span className="text-slate-500">Cliente</span>
            <span className="font-medium text-[#0F172A]">{lastSale.customerName}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Pagamento</span>
            <span className="text-slate-800">{PAYMENT_METHOD_LABELS[lastSale.paymentMethod]}</span>
          </div>
        </div>

        <ul className="py-4 divide-y divide-[#F1F5F9] text-sm">
          {lastSale.items.map((item) => (
            <li key={item.id} className="py-2 flex justify-between gap-4">
              <div>
                <div className="font-medium text-[#0F172A]">{item.productName}</div>
                <div className="text-xs font-mono text-slate-500 tabular-nums">
                  {item.quantity} × {formatMoney(item.unitPrice, currency)}
                </div>
              </div>
              <div className="font-mono font-medium text-[#0F172A] tabular-nums">
                {formatMoney(item.lineTotal, currency)}
              </div>
            </li>
          ))}
        </ul>

        <div className="pt-4 border-t border-[#E4E7EC] space-y-1.5 text-sm">
          <div className="flex justify-between text-slate-600">
            <span>Subtotal</span>
            <span className="font-mono tabular-nums">{formatMoney(lastSale.subtotal, currency)}</span>
          </div>
          {lastSale.discount > 0 && (
            <div className="flex justify-between text-red-700">
              <span>Desconto</span>
              <span className="font-mono tabular-nums">− {formatMoney(lastSale.discount, currency)}</span>
            </div>
          )}
          <div className="flex justify-between text-base font-semibold text-[#0F172A] pt-2 border-t border-[#F1F5F9]">
            <span>Total pago</span>
            <span className="font-mono tabular-nums">{formatMoney(lastSale.total, currency)}</span>
          </div>
        </div>

        <div className="mt-7 flex items-center gap-3 no-print">
          <button
            type="button"
            onClick={() => window.print()}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-[#0F172A] bg-white border border-[#D0D5DD] hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4" strokeWidth={1.75} />
            <span>Imprimir recibo</span>
          </button>
          <button
            type="button"
            onClick={() => setLastSale(null)}
            className="flex-1 px-4 py-2.5 text-sm font-medium text-white bg-[#0F172A] hover:bg-[#1E293B] rounded-lg transition-colors cursor-pointer"
          >
            Nova venda
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {isProPlan && (!isOnline || offlineQueueCount > 0) && (
        <div className="flex flex-wrap items-center justify-between gap-3 bg-amber-50 border border-amber-200 text-amber-900 rounded-lg px-4 py-3 text-xs">
          <div className="flex items-center gap-2">
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>
              {!isOnline
                ? 'Modo Offline ativo — as vendas são guardadas neste dispositivo e sincronizadas quando a internet voltar.'
                : `${offlineQueueCount} venda(s) offline aguardando sincronização com o servidor.`}
            </span>
          </div>
          {isOnline && offlineQueueCount > 0 && (
            <button
              type="button"
              onClick={() => void onSyncOffline()}
              disabled={syncingOffline}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#0F172A] hover:bg-[#1E293B] disabled:opacity-60 rounded-md cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncingOffline ? 'animate-spin' : ''}`} />
              <span>{syncingOffline ? 'Sincronizando...' : 'Sincronizar agora'}</span>
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: product catalog */}
      <div className="lg:col-span-7 flex flex-col gap-4">
        <div className="bg-white border border-[#E4E7EC] rounded-lg p-4 space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar produto por nome, código SKU ou categoria..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-[#D0D5DD] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F172A]/15 focus:border-[#0F172A]"
            />
          </div>

          <div className="flex items-center gap-1 overflow-x-auto pb-1">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-[#0F172A] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {activeProducts.length === 0 ? (
          <div className="bg-white border border-[#E4E7EC] rounded-lg p-10 text-center">
            <p className="text-sm font-medium text-[#0F172A]">Nenhum produto cadastrado</p>
            <p className="text-xs text-slate-500 mt-1">
              Cadastre seus produtos na aba Estoque para iniciar as vendas.
            </p>
            <button
              type="button"
              onClick={onNavigateInventory}
              className="mt-4 px-4 py-2 text-xs font-medium text-white bg-[#0F172A] hover:bg-[#1E293B] rounded-lg transition-colors cursor-pointer"
            >
              Ir para Estoque
            </button>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="bg-white border border-[#E4E7EC] rounded-lg p-8 text-center text-sm text-slate-500">
            Nenhum produto encontrado para "{search}".
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {filteredProducts.map((p) => {
              const inCart = cart.find((c) => c.product.id === p.id)?.quantity ?? 0;
              const outOfStock = p.stockQuantity <= 0;
              const isLow = !outOfStock && p.stockQuantity <= p.minStock;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => addToCart(p)}
                  disabled={outOfStock}
                  className={`text-left bg-white border rounded-lg p-4 transition-colors cursor-pointer flex flex-col justify-between ${
                    outOfStock
                      ? 'border-[#E4E7EC] opacity-55 cursor-not-allowed'
                      : inCart > 0
                      ? 'border-[#0F172A] ring-1 ring-[#0F172A]'
                      : 'border-[#E4E7EC] hover:border-slate-400'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="font-mono">{p.sku}</span>
                      <span className="truncate">{p.category}</span>
                    </div>
                    <div className="mt-1.5 font-medium text-sm text-[#0F172A] leading-snug">
                      {p.name}
                    </div>
                  </div>
                  <div className="mt-4 pt-3 border-t border-[#F1F5F9] flex items-end justify-between gap-2">
                    <div className="font-mono text-base font-semibold text-[#0F172A] tabular-nums">
                      {formatMoney(p.salePrice, currency)}
                    </div>
                    <div className="text-right">
                      <div
                        className={`text-xs font-medium tabular-nums ${
                          outOfStock
                            ? 'text-red-700'
                            : isLow
                            ? 'text-amber-700'
                            : 'text-slate-600'
                        }`}
                      >
                        {outOfStock
                          ? 'Esgotado'
                          : `${p.stockQuantity} ${p.unit}`}
                      </div>
                      {inCart > 0 && (
                        <div className="text-[11px] font-medium text-emerald-700 tabular-nums">
                          {inCart} no carrinho
                        </div>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Right: active checkout cart */}
      <div className="lg:col-span-5 bg-white border border-[#E4E7EC] rounded-lg flex flex-col">
        <div className="px-5 py-4 border-b border-[#E4E7EC] flex items-center justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-[#0F172A]">
              Carrinho da venda
            </h2>
            <p className="text-xs text-slate-500 tabular-nums">
              {cart.reduce((s, l) => s + l.quantity, 0)} unidade(s) selecionada(s)
            </p>
          </div>
          {cart.length > 0 && (
            <button
              type="button"
              onClick={() => setCart([])}
              className="text-xs text-red-700 hover:underline cursor-pointer"
            >
              Limpar
            </button>
          )}
        </div>

        {/* Cart items */}
        <div className="flex-1 min-h-[180px] max-h-[340px] overflow-y-auto px-5 divide-y divide-[#F1F5F9]">
          {cart.length === 0 ? (
            <div className="py-14 text-center text-sm text-slate-500">
              Clique nos produtos à esquerda para adicionar ao pedido.
            </div>
          ) : (
            cart.map((line) => (
              <div key={line.product.id} className="py-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-[#0F172A] truncate">
                    {line.product.name}
                  </div>
                  <div className="text-xs font-mono text-slate-500 tabular-nums">
                    {formatMoney(line.unitPrice, currency)} / {line.product.unit}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => updateLineQty(line.product.id, -1)}
                    aria-label="Diminuir quantidade"
                    className="w-7 h-7 flex items-center justify-center rounded border border-[#D0D5DD] hover:bg-slate-50 text-slate-700 cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-7 text-center font-mono text-sm font-medium tabular-nums">
                    {line.quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => updateLineQty(line.product.id, 1)}
                    aria-label="Aumentar quantidade"
                    className="w-7 h-7 flex items-center justify-center rounded border border-[#D0D5DD] hover:bg-slate-50 text-slate-700 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="text-right w-24 shrink-0">
                  <div className="font-mono text-sm font-semibold text-[#0F172A] tabular-nums">
                    {formatMoney(line.unitPrice * line.quantity, currency)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => removeLine(line.product.id)}
                  aria-label="Remover item"
                  className="text-slate-400 hover:text-red-700 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))
          )}
        </div>

        {/* Checkout controls */}
        <div className="p-5 border-t border-[#E4E7EC] space-y-4 bg-[#F8F9FB]/60">
          {/* Customer selector */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-medium text-slate-700">Cliente</label>
              <button
                type="button"
                onClick={() => setShowNewCustomer((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#0F172A] hover:underline cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>{showNewCustomer ? 'Cancelar' : 'Novo cliente'}</span>
              </button>
            </div>
            {showNewCustomer ? (
              <form onSubmit={handleQuickCustomer} className="space-y-2 p-3 bg-white border border-[#E4E7EC] rounded-lg">
                <input
                  type="text"
                  value={newCustomerName}
                  onChange={(e) => setNewCustomerName(e.target.value)}
                  placeholder="Nome completo ou razão social"
                  required
                  className="w-full px-3 py-1.5 text-sm border border-[#D0D5DD] rounded-md"
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newCustomerPhone}
                    onChange={(e) => setNewCustomerPhone(e.target.value)}
                    placeholder="Telefone (opcional)"
                    className="flex-1 px-3 py-1.5 text-sm border border-[#D0D5DD] rounded-md"
                  />
                  <button
                    type="submit"
                    disabled={creatingCustomer}
                    className="px-3 py-1.5 text-xs font-medium text-white bg-[#0F172A] rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Salvar
                  </button>
                </div>
              </form>
            ) : (
              <select
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-lg focus:outline-none focus:border-[#0F172A]"
              >
                <option value="">Cliente Balcão (não identificado)</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Forma de pagamento
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-lg focus:outline-none focus:border-[#0F172A]"
              >
                <option value="multicaixa">Multicaixa / TPA</option>
                <option value="dinheiro">Dinheiro / Numerário</option>
                <option value="transferencia">Transferência</option>
                <option value="cartao_debito">Cartão de Débito</option>
                <option value="cartao_credito">Cartão de Crédito</option>
                <option value="pix">PIX</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Desconto ({currency})
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={discountInput}
                onChange={(e) => setDiscountInput(e.target.value)}
                placeholder="0,00"
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#D0D5DD] rounded-lg focus:outline-none focus:border-[#0F172A] tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Observações (opcional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex.: entrega expressa, pedido online..."
              className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-lg focus:outline-none focus:border-[#0F172A]"
            />
          </div>

          {/* Totals */}
          <div className="pt-3 border-t border-[#E4E7EC] space-y-1.5 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span className="font-mono tabular-nums">{formatMoney(subtotal, currency)}</span>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-red-700">
                <span>Desconto</span>
                <span className="font-mono tabular-nums">− {formatMoney(discount, currency)}</span>
              </div>
            )}
            <div className="flex justify-between text-lg font-semibold text-[#0F172A] pt-1">
              <span>Total</span>
              <span className="font-mono tabular-nums">{formatMoney(total, currency)}</span>
            </div>
            {isProPlan && exchangeRate && currency === 'AOA' && total > 0 && (
              <div className="flex justify-end gap-3 text-[11px] font-mono text-slate-500 tabular-nums">
                <span>≈ {formatMoney(total / exchangeRate.usdToAoa, 'USD')}</span>
                <span>≈ {formatMoney(total / exchangeRate.eurToAoa, 'EUR')}</span>
              </div>
            )}
          </div>

          {error && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="button"
            onClick={handleFinishSale}
            disabled={submitting || cart.length === 0}
            className="w-full py-3 px-4 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#0D655E] disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
          >
            {submitting
              ? 'Registrando venda...'
              : `Finalizar Venda · ${formatMoney(total, currency)}`}
          </button>
        </div>
      </div>
      </div>
    </div>
  );
}
