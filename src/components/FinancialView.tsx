import { useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Download,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { ExchangeRatesPanel } from './ExchangeRatesPanel';
import type {
  CompanyRole,
  CurrencyCode,
  ExchangeRate,
  FinancialEntry,
  FinancialStatus,
  FinancialType,
} from '../shared/types';
import {
  EXPENSE_CATEGORIES,
  REVENUE_CATEGORIES,
  exportToCsv,
  formatDateShort,
  formatMoney,
  todayIsoDate,
} from '../shared/types';

interface FinancialViewProps {
  entries: FinancialEntry[];
  loading: boolean;
  currency: CurrencyCode;
  onCreateEntry: (payload: {
    type: FinancialType;
    category: string;
    description: string;
    amount: number;
    paymentMethod?: string | null;
    status: FinancialStatus;
    dueDate: string;
  }) => Promise<void>;
  onToggleStatus: (id: number, status: FinancialStatus) => Promise<void>;
  onDeleteEntry: (id: number) => Promise<void>;
  userRole: CompanyRole;
  latestExchangeRate: ExchangeRate | null;
  exchangeRateHistory: ExchangeRate[];
  onSaveExchangeRate: (payload: {
    usdToAoa: number;
    eurToAoa: number;
    notes?: string;
  }) => Promise<void>;
}

export function FinancialView({
  entries,
  loading,
  currency,
  onCreateEntry,
  onToggleStatus,
  onDeleteEntry,
  userRole,
  latestExchangeRate,
  exchangeRateHistory,
  onSaveExchangeRate,
}: FinancialViewProps) {
  const [subTab, setSubTab] = useState<'lancamentos' | 'cambio'>('lancamentos');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'todos' | FinancialType>('todos');
  const [statusFilter, setStatusFilter] = useState<'todos' | FinancialStatus>('todos');
  const [modalOpen, setModalOpen] = useState(false);

  const [type, setType] = useState<FinancialType>('despesa');
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('multicaixa');
  const [status, setStatus] = useState<FinancialStatus>('pago');
  const [dueDate, setDueDate] = useState(todayIsoDate());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((e) => {
      if (typeFilter !== 'todos' && e.type !== typeFilter) return false;
      if (statusFilter !== 'todos' && e.status !== statusFilter) return false;
      if (!q) return true;
      return (
        e.description.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q)
      );
    });
  }, [entries, search, typeFilter, statusFilter]);

  const metrics = useMemo(() => {
    const paidIn = entries
      .filter((e) => e.type === 'receita' && e.status === 'pago')
      .reduce((sum, e) => sum + e.amount, 0);
    const paidOut = entries
      .filter((e) => e.type === 'despesa' && e.status === 'pago')
      .reduce((sum, e) => sum + e.amount, 0);
    const pendingIn = entries
      .filter((e) => e.type === 'receita' && e.status === 'pendente')
      .reduce((sum, e) => sum + e.amount, 0);
    const pendingOut = entries
      .filter((e) => e.type === 'despesa' && e.status === 'pendente')
      .reduce((sum, e) => sum + e.amount, 0);
    return { paidIn, paidOut, balance: paidIn - paidOut, pendingIn, pendingOut };
  }, [entries]);

  const openModal = (initialType: FinancialType) => {
    setError(null);
    setType(initialType);
    setCategory(initialType === 'despesa' ? EXPENSE_CATEGORIES[0] : REVENUE_CATEGORIES[1]);
    setDescription('');
    setAmount('');
    setPaymentMethod('multicaixa');
    setStatus('pago');
    setDueDate(todayIsoDate());
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsedAmount = Number(amount.replace(',', '.'));
    if (!parsedAmount || parsedAmount <= 0) {
      setError('Informe um valor maior que zero.');
      return;
    }
    setSaving(true);
    try {
      await onCreateEntry({
        type,
        category,
        description: description.trim(),
        amount: parsedAmount,
        paymentMethod,
        status,
        dueDate,
      });
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar lançamento.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (entry: FinancialEntry) => {
    setError(null);
    try {
      await onDeleteEntry(entry.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao excluir lançamento.');
    }
  };

  const handleExport = () => {
    exportToCsv(
      `financeiro-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Vencimento', 'Tipo', 'Categoria', 'Descrição', 'Status', 'Valor'],
      filtered.map((e) => [
        formatDateShort(e.dueDate),
        e.type === 'receita' ? 'Receita' : 'Despesa',
        e.category,
        e.description,
        e.status === 'pago' ? 'Pago' : 'Pendente',
        (e.type === 'despesa' ? -e.amount : e.amount).toFixed(2).replace('.', ','),
      ]),
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit">
        {([
          ['lancamentos', 'Lançamentos'],
          ['cambio', 'Câmbio Diário (AOA ↔ USD/EUR)'],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setSubTab(key)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              subTab === key
                ? 'bg-white text-[#0F172A] shadow-xs'
                : 'text-slate-600 hover:text-[#0F172A]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {subTab === 'cambio' ? (
        <ExchangeRatesPanel
          latest={latestExchangeRate}
          history={exchangeRateHistory}
          userRole={userRole}
          onSaveRate={onSaveExchangeRate}
        />
      ) : (
        <>
      {/* Cashflow KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E4E7EC] rounded-lg px-5 py-4">
          <div className="text-xs font-medium text-slate-500">Receitas realizadas</div>
          <div className="mt-1 font-mono text-xl font-semibold text-emerald-700 tabular-nums">
            {formatMoney(metrics.paidIn, currency)}
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            A receber: {formatMoney(metrics.pendingIn, currency)}
          </div>
        </div>
        <div className="bg-white border border-[#E4E7EC] rounded-lg px-5 py-4">
          <div className="text-xs font-medium text-slate-500">Despesas pagas</div>
          <div className="mt-1 font-mono text-xl font-semibold text-red-700 tabular-nums">
            {formatMoney(metrics.paidOut, currency)}
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            A pagar: {formatMoney(metrics.pendingOut, currency)}
          </div>
        </div>
        <div className="bg-white border border-[#E4E7EC] rounded-lg px-5 py-4">
          <div className="text-xs font-medium text-slate-500">Saldo líquido realizado</div>
          <div
            className={`mt-1 font-mono text-xl font-semibold tabular-nums ${
              metrics.balance >= 0 ? 'text-[#0F172A]' : 'text-red-700'
            }`}
          >
            {formatMoney(metrics.balance, currency)}
          </div>
          <div className="mt-1 text-xs text-slate-500">Receitas − Despesas pagas</div>
        </div>
        <div className="bg-white border border-[#E4E7EC] rounded-lg px-5 py-4 flex flex-col justify-center gap-2">
          <button
            type="button"
            onClick={() => openModal('despesa')}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-[#0F172A] hover:bg-[#1E293B] rounded-lg cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nova Despesa</span>
          </button>
          <button
            type="button"
            onClick={() => openModal('receita')}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F172A] bg-white border border-[#D0D5DD] hover:bg-slate-50 rounded-lg cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Outra Receita</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center justify-between gap-4 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2.5">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Toolbar */}
      <div className="bg-white border border-[#E4E7EC] rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[240px]">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar descrição ou categoria..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-[#D0D5DD] rounded-lg focus:outline-none focus:border-[#0F172A]"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {([
              ['todos', 'Todos'],
              ['receita', 'Receitas'],
              ['despesa', 'Despesas'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTypeFilter(key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                  typeFilter === key
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-slate-600 hover:text-[#0F172A]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'todos' | FinancialStatus)}
            className="px-3 py-2 text-xs font-medium bg-white border border-[#D0D5DD] rounded-lg"
          >
            <option value="todos">Todos os status</option>
            <option value="pago">Pagos / Recebidos</option>
            <option value="pendente">Pendentes</option>
          </select>
        </div>

        <button
          type="button"
          onClick={handleExport}
          disabled={filtered.length === 0}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#0F172A] bg-white border border-[#D0D5DD] hover:bg-slate-50 disabled:opacity-50 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Exportar CSV</span>
        </button>
      </div>

      {/* Ledger table */}
      <div className="bg-white border border-[#E4E7EC] rounded-lg overflow-hidden">
        {loading && entries.length === 0 ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-10 bg-slate-100 rounded animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-[#0F172A]">Nenhum lançamento encontrado</p>
            <p className="text-xs text-slate-500 mt-1">
              Registre despesas operacionais ou realize vendas para popular o fluxo de caixa.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#F8F9FB] text-left text-xs font-medium text-slate-500 border-b border-[#E4E7EC]">
                  <th className="py-2.5 px-5">Data</th>
                  <th className="py-2.5 px-4">Descrição</th>
                  <th className="py-2.5 px-4">Categoria</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Valor</th>
                  <th className="py-2.5 px-5 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {filtered.map((entry) => (
                  <tr key={entry.id} className="hover:bg-[#F8F9FB] transition-colors">
                    <td className="py-2.5 px-5 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                      {formatDateShort(entry.dueDate)}
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="font-medium text-[#0F172A]">{entry.description}</div>
                      {entry.saleId && (
                        <div className="text-[11px] text-slate-500">
                          Gerado automaticamente pela venda
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {entry.type === 'receita' ? 'Receita' : 'Despesa'} · {entry.category}
                    </td>
                    <td className="py-2.5 px-4 text-xs font-medium whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() =>
                          onToggleStatus(entry.id, entry.status === 'pago' ? 'pendente' : 'pago')
                        }
                        title="Alternar status"
                        className={`inline-flex items-center gap-1 cursor-pointer hover:underline ${
                          entry.status === 'pago' ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {entry.status === 'pago' ? (
                          <Check className="w-3.5 h-3.5" strokeWidth={2} />
                        ) : (
                          <Clock className="w-3.5 h-3.5" strokeWidth={2} />
                        )}
                        <span>{entry.status === 'pago' ? 'Pago' : 'Pendente'}</span>
                      </button>
                    </td>
                    <td
                      className={`py-2.5 px-4 text-right font-mono font-medium tabular-nums whitespace-nowrap ${
                        entry.type === 'receita' ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {entry.type === 'receita' ? '+' : '−'}{' '}
                      {formatMoney(entry.amount, currency)}
                    </td>
                    <td className="py-2.5 px-5 text-right">
                      {!entry.saleId ? (
                        <button
                          type="button"
                          onClick={() => handleDelete(entry)}
                          aria-label="Excluir lançamento"
                          className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      ) : (
                        <span className="text-[11px] text-slate-400">Vinculado</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create entry modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4">
          <form
            onSubmit={handleSave}
            className="w-full max-w-md bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E4E7EC]">
              <h3 className="font-display text-lg font-semibold text-[#0F172A]">
                {type === 'despesa' ? 'Registrar despesa' : 'Registrar receita'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['despesa', 'receita'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setType(t);
                    setCategory(t === 'despesa' ? EXPENSE_CATEGORIES[0] : REVENUE_CATEGORIES[1]);
                  }}
                  className={`flex-1 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                    type === t
                      ? 'bg-white text-[#0F172A] shadow-xs'
                      : 'text-slate-600 hover:text-[#0F172A]'
                  }`}
                >
                  {t === 'despesa' ? 'Despesa' : 'Receita'}
                </button>
              ))}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Descrição</label>
              <input
                type="text"
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={type === 'despesa' ? 'Ex.: Aluguel mensal' : 'Ex.: Prestação de serviço'}
                className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-lg"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Categoria</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-lg"
                >
                  {(type === 'despesa' ? EXPENSE_CATEGORIES : REVENUE_CATEGORIES).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Valor ({currency})
                </label>
                <input
                  type="number"
                  required
                  min="0.01"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0,00"
                  className="w-full px-3 py-2 text-sm font-mono border border-[#D0D5DD] rounded-lg tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Data</label>
                <input
                  type="date"
                  required
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-[#D0D5DD] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as FinancialStatus)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-lg"
                >
                  <option value="pago">Pago / Recebido</option>
                  <option value="pendente">Pendente</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Forma de pagamento
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-lg"
              >
                <option value="multicaixa">Multicaixa / TPA</option>
                <option value="transferencia">Transferência</option>
                <option value="dinheiro">Dinheiro</option>
                <option value="cartao_debito">Cartão de Débito</option>
                <option value="cartao_credito">Cartão de Crédito</option>
                <option value="pix">PIX</option>
              </select>
            </div>

            <div className="pt-2 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 text-xs font-medium text-slate-700 border border-[#D0D5DD] rounded-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-xs font-medium text-white bg-[#0F172A] hover:bg-[#1E293B] disabled:opacity-60 rounded-lg cursor-pointer"
              >
                {saving ? 'Salvando...' : 'Salvar lançamento'}
              </button>
            </div>
          </form>
        </div>
      )}
        </>
      )}
    </div>
  );
}
