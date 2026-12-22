import { useMemo, useState } from 'react';
import {
  Ban,
  Download,
  Eye,
  Printer,
  Search,
  X,
} from 'lucide-react';
import type { CurrencyCode, PaymentMethod, Sale } from '../shared/types';
import {
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHOD_SHORT,
  exportToCsv,
  formatDateTime,
  formatMoney,
} from '../shared/types';

interface SalesViewProps {
  sales: Sale[];
  loading: boolean;
  currency: CurrencyCode;
  onCancelSale: (saleId: number) => Promise<void>;
  onNavigatePos: () => void;
}

export function SalesView({
  sales,
  loading,
  currency,
  onCancelSale,
  onNavigatePos,
}: SalesViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'todas' | 'concluida' | 'cancelada'>('todas');
  const [paymentFilter, setPaymentFilter] = useState<'todos' | PaymentMethod>('todos');
  const [selectedSale, setSelectedSale] = useState<Sale | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Sale | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filteredSales = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sales.filter((s) => {
      if (statusFilter !== 'todas' && s.status !== statusFilter) return false;
      if (paymentFilter !== 'todos' && s.paymentMethod !== paymentFilter) return false;
      if (!q) return true;
      return (
        s.saleNumber.toLowerCase().includes(q) ||
        s.customerName.toLowerCase().includes(q) ||
        s.items.some((i) => i.productName.toLowerCase().includes(q))
      );
    });
  }, [sales, search, statusFilter, paymentFilter]);

  const totals = useMemo(() => {
    const active = filteredSales.filter((s) => s.status === 'concluida');
    const revenue = active.reduce((sum, s) => sum + s.total, 0);
    const profit = active.reduce((sum, s) => sum + (s.total - s.totalCost), 0);
    return { count: active.length, revenue, profit };
  }, [filteredSales]);

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setError(null);
    setCancelling(true);
    try {
      await onCancelSale(cancelTarget.id);
      setCancelTarget(null);
      if (selectedSale?.id === cancelTarget.id) {
        setSelectedSale(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao cancelar venda.');
    } finally {
      setCancelling(false);
    }
  };

  const handleExport = () => {
    exportToCsv(
      `vendas-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Pedido', 'Data', 'Cliente', 'Pagamento', 'Status', 'Subtotal', 'Desconto', 'Total', 'Custo (CMV)', 'Lucro Bruto'],
      filteredSales.map((s) => [
        s.saleNumber,
        formatDateTime(s.saleDate),
        s.customerName,
        PAYMENT_METHOD_SHORT[s.paymentMethod],
        s.status === 'concluida' ? 'Concluída' : 'Cancelada',
        s.subtotal.toFixed(2).replace('.', ','),
        s.discount.toFixed(2).replace('.', ','),
        s.total.toFixed(2).replace('.', ','),
        s.totalCost.toFixed(2).replace('.', ','),
        (s.total - s.totalCost).toFixed(2).replace('.', ','),
      ]),
    );
  };

  return (
    <div className="space-y-5">
      {/* Summary strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#E4E7EC] rounded-lg px-5 py-4">
          <div className="text-xs font-medium text-slate-500">Vendas concluídas (filtro)</div>
          <div className="mt-1 font-mono text-xl font-semibold text-[#0F172A] tabular-nums">
            {totals.count}
          </div>
        </div>
        <div className="bg-white border border-[#E4E7EC] rounded-lg px-5 py-4">
          <div className="text-xs font-medium text-slate-500">Receita total</div>
          <div className="mt-1 font-mono text-xl font-semibold text-[#0F172A] tabular-nums">
            {formatMoney(totals.revenue, currency)}
          </div>
        </div>
        <div className="bg-white border border-[#E4E7EC] rounded-lg px-5 py-4">
          <div className="text-xs font-medium text-slate-500">Lucro bruto estimado</div>
          <div className="mt-1 font-mono text-xl font-semibold text-emerald-700 tabular-nums">
            {formatMoney(totals.profit, currency)}
          </div>
        </div>
      </div>

      {/* Filters toolbar */}
      <div className="bg-white border border-[#E4E7EC] rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[240px]">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar pedido, cliente ou produto..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-[#D0D5DD] rounded-lg focus:outline-none focus:border-[#0F172A]"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['todas', 'concluida', 'cancelada'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === st
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-slate-600 hover:text-[#0F172A]'
                }`}
              >
                {st === 'todas' ? 'Todas' : st === 'concluida' ? 'Concluídas' : 'Canceladas'}
              </button>
            ))}
          </div>

          <select
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value as 'todos' | PaymentMethod)}
            className="px-3 py-2 text-xs font-medium bg-white border border-[#D0D5DD] rounded-lg focus:outline-none focus:border-[#0F172A]"
          >
            <option value="todos">Todos os pagamentos</option>
            <option value="multicaixa">Multicaixa / TPA</option>
            <option value="dinheiro">Dinheiro</option>
            <option value="transferencia">Transferência</option>
            <option value="cartao_debito">Cartão de Débito</option>
            <option value="cartao_credito">Cartão de Crédito</option>
            <option value="pix">PIX</option>
          </select>
        </div>

        <button
          type="button"
          onClick={handleExport}
          disabled={filteredSales.length === 0}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#0F172A] bg-white border border-[#D0D5DD] hover:bg-slate-50 disabled:opacity-50 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" strokeWidth={1.75} />
          <span>Exportar CSV</span>
        </button>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#E4E7EC] rounded-lg overflow-hidden">
        {loading && sales.length === 0 ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-10 bg-slate-100 rounded animate-pulse" />
            ))}
          </div>
        ) : filteredSales.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-[#0F172A]">Nenhuma venda encontrada</p>
            <p className="text-xs text-slate-500 mt-1">
              {sales.length === 0
                ? 'Registre sua primeira venda no Ponto de Venda.'
                : 'Ajuste os filtros de busca para ver outros registros.'}
            </p>
            {sales.length === 0 && (
              <button
                type="button"
                onClick={onNavigatePos}
                className="mt-4 px-4 py-2 text-xs font-medium text-white bg-[#0F172A] rounded-lg cursor-pointer"
              >
                Abrir Ponto de Venda
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#F8F9FB] text-left text-xs font-medium text-slate-500 border-b border-[#E4E7EC]">
                  <th className="py-2.5 px-5">Pedido</th>
                  <th className="py-2.5 px-4">Data</th>
                  <th className="py-2.5 px-4">Cliente</th>
                  <th className="py-2.5 px-4">Itens</th>
                  <th className="py-2.5 px-4">Pagamento</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Lucro bruto</th>
                  <th className="py-2.5 px-4 text-right">Total</th>
                  <th className="py-2.5 px-5 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {filteredSales.map((s) => {
                  const grossProfit = s.total - s.totalCost;
                  const itemCount = s.items.reduce((sum, i) => sum + i.quantity, 0);
                  return (
                    <tr key={s.id} className="hover:bg-[#F8F9FB] transition-colors">
                      <td className="py-2.5 px-5 font-mono text-xs font-semibold text-[#0F172A]">
                        {s.saleNumber}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {formatDateTime(s.saleDate)}
                      </td>
                      <td className="py-2.5 px-4 text-slate-800">{s.customerName}</td>
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-600 tabular-nums">
                        {itemCount} un
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {PAYMENT_METHOD_SHORT[s.paymentMethod]}
                      </td>
                      <td className="py-2.5 px-4 text-xs font-medium whitespace-nowrap">
                        <span
                          className={
                            s.status === 'concluida' ? 'text-emerald-700' : 'text-red-700'
                          }
                        >
                          {s.status === 'concluida' ? 'Concluída' : 'Cancelada'}
                        </span>
                      </td>
                      <td
                        className={`py-2.5 px-4 text-right font-mono text-xs tabular-nums ${
                          s.status === 'cancelada'
                            ? 'text-slate-400'
                            : grossProfit >= 0
                            ? 'text-emerald-700'
                            : 'text-red-700'
                        }`}
                      >
                        {formatMoney(grossProfit, currency)}
                      </td>
                      <td
                        className={`py-2.5 px-4 text-right font-mono font-medium tabular-nums ${
                          s.status === 'cancelada'
                            ? 'text-slate-400 line-through'
                            : 'text-[#0F172A]'
                        }`}
                      >
                        {formatMoney(s.total, currency)}
                      </td>
                      <td className="py-2.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedSale(s)}
                            aria-label="Ver detalhes"
                            title="Ver recibo"
                            className="p-1.5 text-slate-500 hover:text-[#0F172A] hover:bg-slate-100 rounded cursor-pointer"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {s.status === 'concluida' && (
                            <button
                              type="button"
                              onClick={() => {
                                setError(null);
                                setCancelTarget(s);
                              }}
                              aria-label="Cancelar venda"
                              title="Cancelar e estornar estoque"
                              className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded cursor-pointer"
                            >
                              <Ban className="w-4 h-4" />
                            </button>
                          )}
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

      {/* Sale detail modal */}
      {selectedSale && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white border border-[#E4E7EC] rounded-xl p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#E4E7EC]">
              <div>
                <h3 className="font-display text-lg font-semibold text-[#0F172A]">
                  Pedido {selectedSale.saleNumber}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {formatDateTime(selectedSale.saleDate)} ·{' '}
                  <span className={selectedSale.status === 'concluida' ? 'text-emerald-700 font-medium' : 'text-red-700 font-medium'}>
                    {selectedSale.status === 'concluida' ? 'Concluída' : 'Cancelada'}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSale(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer no-print"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="py-4 space-y-1.5 text-sm border-b border-[#E4E7EC]">
              <div className="flex justify-between">
                <span className="text-slate-500">Cliente</span>
                <span className="font-medium text-[#0F172A]">{selectedSale.customerName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Pagamento</span>
                <span className="text-slate-800">
                  {PAYMENT_METHOD_LABELS[selectedSale.paymentMethod]}
                </span>
              </div>
              {selectedSale.notes && (
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">Observação</span>
                  <span className="text-slate-800 text-right">{selectedSale.notes}</span>
                </div>
              )}
            </div>

            <ul className="py-3 divide-y divide-[#F1F5F9] text-sm">
              {selectedSale.items.map((item) => (
                <li key={item.id} className="py-2.5 flex items-center justify-between gap-4">
                  <div>
                    <div className="font-medium text-[#0F172A]">{item.productName}</div>
                    <div className="text-xs font-mono text-slate-500 tabular-nums">
                      {item.productSku} · {item.quantity} × {formatMoney(item.unitPrice, currency)}
                    </div>
                  </div>
                  <div className="font-mono font-medium tabular-nums text-[#0F172A]">
                    {formatMoney(item.lineTotal, currency)}
                  </div>
                </li>
              ))}
            </ul>

            <div className="pt-4 border-t border-[#E4E7EC] space-y-1.5 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">
                  {formatMoney(selectedSale.subtotal, currency)}
                </span>
              </div>
              {selectedSale.discount > 0 && (
                <div className="flex justify-between text-red-700">
                  <span>Desconto</span>
                  <span className="font-mono tabular-nums">
                    − {formatMoney(selectedSale.discount, currency)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-base font-semibold text-[#0F172A] pt-1">
                <span>Total</span>
                <span className="font-mono tabular-nums">
                  {formatMoney(selectedSale.total, currency)}
                </span>
              </div>
              <div className="flex justify-between text-xs text-slate-500 pt-1">
                <span>Custo (CMV)</span>
                <span className="font-mono tabular-nums">
                  {formatMoney(selectedSale.totalCost, currency)}
                </span>
              </div>
              <div className="flex justify-between text-xs font-medium text-emerald-700">
                <span>Lucro bruto da venda</span>
                <span className="font-mono tabular-nums">
                  {formatMoney(selectedSale.total - selectedSale.totalCost, currency)}
                </span>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-3 no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#0F172A] border border-[#D0D5DD] hover:bg-slate-50 rounded-lg cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Imprimir</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedSale(null)}
                className="px-4 py-2 text-xs font-medium text-white bg-[#0F172A] hover:bg-[#1E293B] rounded-lg cursor-pointer"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cancel confirmation modal */}
      {cancelTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border border-[#E4E7EC] rounded-xl p-6">
            <h3 className="font-display text-lg font-semibold text-[#0F172A]">
              Cancelar venda {cancelTarget.saleNumber}?
            </h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Ao cancelar, todos os produtos retornam automaticamente ao estoque e a receita
              vinculada é estornada dos relatórios financeiros.
            </p>
            {error && (
              <p className="mt-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {error}
              </p>
            )}
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                disabled={cancelling}
                className="px-4 py-2 text-xs font-medium text-slate-700 border border-[#D0D5DD] hover:bg-slate-50 rounded-lg cursor-pointer"
              >
                Voltar
              </button>
              <button
                type="button"
                onClick={handleConfirmCancel}
                disabled={cancelling}
                className="px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 disabled:opacity-60 rounded-lg cursor-pointer"
              >
                {cancelling ? 'Cancelando...' : 'Confirmar cancelamento'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
