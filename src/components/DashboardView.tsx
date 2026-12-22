import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Database,
  Plus,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { CurrencyCode, DashboardSummary } from '../shared/types';
import {
  PAYMENT_METHOD_SHORT,
  formatDateTime,
  formatMoney,
} from '../shared/types';

interface DashboardViewProps {
  data: DashboardSummary | null;
  loading: boolean;
  currency: CurrencyCode;
  onNavigate: (tab: 'dashboard' | 'pos' | 'sales' | 'inventory' | 'financial' | 'reports' | 'team' | 'subscription' | 'admin') => void;
  onSeedSampleData: () => Promise<void>;
  seeding: boolean;
}

export function DashboardView({
  data,
  loading,
  currency,
  onNavigate,
  onSeedSampleData,
  seeding,
}: DashboardViewProps) {
  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-white border border-[#E4E7EC] rounded-lg animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 h-80 bg-white border border-[#E4E7EC] rounded-lg animate-pulse" />
          <div className="h-80 bg-white border border-[#E4E7EC] rounded-lg animate-pulse" />
        </div>
      </div>
    );
  }

  if (!data) {
    return null;
  }

  const isEmpty = data.totalProducts === 0 && data.salesCount === 0 && data.totalExpenses === 0;

  if (isEmpty) {
    return (
      <div className="bg-white border border-[#E4E7EC] rounded-xl p-10 max-w-2xl">
        <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
          Bem-vindo ao CaixaFlux
        </h2>
        <p className="mt-2 text-sm text-slate-600 leading-relaxed">
          Seu banco de dados está pronto e vazio. Cadastre seu primeiro produto para começar a vender
          ou carregue um conjunto realista de produtos, clientes, vendas e despesas para explorar
          todos os gráficos e relatórios agora mesmo.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('inventory')}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#0F172A] hover:bg-[#1E293B] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" strokeWidth={1.75} />
            <span>Cadastrar primeiro produto</span>
          </button>
          <button
            type="button"
            onClick={onSeedSampleData}
            disabled={seeding}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#0F172A] bg-white border border-[#D0D5DD] hover:bg-slate-50 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Database className="w-4 h-4" strokeWidth={1.75} />
            <span>{seeding ? 'Carregando...' : 'Carregar dados de exemplo'}</span>
          </button>
        </div>
      </div>
    );
  }

  const revenueDeltaPct =
    data.previousRevenue > 0
      ? ((data.totalRevenue - data.previousRevenue) / data.previousRevenue) * 100
      : null;

  return (
    <div className="space-y-6">
      {/* KPI strip - 4 clean flat cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E4E7EC] rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">Receita (últimos 30 dias)</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#0F172A] tabular-nums">
            {formatMoney(data.totalRevenue, currency)}
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
            {revenueDeltaPct !== null ? (
              <>
                {revenueDeltaPct >= 0 ? (
                  <ArrowUpRight className="w-3.5 h-3.5 text-emerald-700" strokeWidth={2} />
                ) : (
                  <ArrowDownRight className="w-3.5 h-3.5 text-red-700" strokeWidth={2} />
                )}
                <span
                  className={
                    revenueDeltaPct >= 0
                      ? 'text-emerald-700 font-medium tabular-nums'
                      : 'text-red-700 font-medium tabular-nums'
                  }
                >
                  {revenueDeltaPct >= 0 ? '+' : ''}
                  {revenueDeltaPct.toFixed(1)}%
                </span>
                <span>vs. 30 dias anteriores</span>
              </>
            ) : (
              <span>{data.salesCount} vendas concluídas</span>
            )}
          </div>
        </div>

        <div className="bg-white border border-[#E4E7EC] rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">Lucro líquido (30 dias)</div>
          <div
            className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
              data.netProfit >= 0 ? 'text-[#0F172A]' : 'text-red-700'
            }`}
          >
            {formatMoney(data.netProfit, currency)}
          </div>
          <div className="mt-2 flex items-center gap-2 text-xs text-slate-500">
            <span>Margem líquida</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono font-medium text-slate-700 tabular-nums">
              {data.netMarginPct.toFixed(1)}%
            </span>
          </div>
        </div>

        <div className="bg-white border border-[#E4E7EC] rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">Vendas & ticket médio</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#0F172A] tabular-nums">
            {formatMoney(data.averageTicket, currency)}
          </div>
          <div className="mt-2 flex items-center gap-2 text-xs text-slate-500">
            <span className="font-mono tabular-nums">{data.salesCount}</span>
            <span>pedidos</span>
            <span aria-hidden="true">·</span>
            <span>Despesas:</span>
            <span className="font-mono tabular-nums text-slate-700">
              {formatMoney(data.totalExpenses, currency)}
            </span>
          </div>
        </div>

        <div className="bg-white border border-[#E4E7EC] rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">Valor em estoque (custo)</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#0F172A] tabular-nums">
            {formatMoney(data.inventoryValueCost, currency)}
          </div>
          <div className="mt-2 flex items-center gap-2 text-xs text-slate-500">
            <span className="tabular-nums">{data.totalProducts} produtos</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              Venda: {formatMoney(data.inventoryValueRetail, currency)}
            </span>
          </div>
        </div>
      </div>

      {/* Middle split: chart + low stock alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 bg-white border border-[#E4E7EC] rounded-lg p-6 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="font-display text-base font-semibold text-[#0F172A]">
                Fluxo de caixa diário
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Receitas recebidas e despesas pagas nos últimos 30 dias
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#0F766E]" />
                Receitas
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#DC2626]" />
                Despesas
              </span>
            </div>
          </div>

          <div className="flex-1 min-h-[260px]">
            <ResponsiveContainer width="100%" height={270}>
              <AreaChart
                data={data.cashflowSeries}
                margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0F766E" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#0F766E" stopOpacity={0.01} />
                  </linearGradient>
                  <linearGradient id="expFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#DC2626" stopOpacity={0.14} />
                    <stop offset="95%" stopColor="#DC2626" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E4E7EC" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'IBM Plex Mono' }}
                  tickLine={false}
                  axisLine={{ stroke: '#E4E7EC' }}
                  minTickGap={24}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'IBM Plex Mono' }}
                  tickLine={false}
                  axisLine={false}
                  width={68}
                  tickFormatter={(v) =>
                    Number(v) >= 1000 ? `${(Number(v) / 1000).toFixed(1)}k` : String(v)
                  }
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E4E7EC',
                    borderRadius: 8,
                    fontSize: 12,
                    fontFamily: 'IBM Plex Mono',
                  }}
                  formatter={(value: unknown, name: unknown) => [
                    formatMoney(Number(value), currency),
                    name === 'receita' ? 'Receitas' : 'Despesas',
                  ]}
                  labelFormatter={(label) => `Dia ${label}`}
                />
                <Area
                  type="monotone"
                  dataKey="receita"
                  stroke="#0F766E"
                  strokeWidth={2}
                  fill="url(#revFill)"
                />
                <Area
                  type="monotone"
                  dataKey="despesa"
                  stroke="#DC2626"
                  strokeWidth={1.75}
                  fill="url(#expFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 bg-white border border-[#E4E7EC] rounded-lg p-6 flex flex-col">
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#E4E7EC]">
            <div>
              <h2 className="font-display text-base font-semibold text-[#0F172A]">
                Atenção no estoque
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {data.outOfStockCount} esgotados · {data.lowStockProducts.length} abaixo do mínimo
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="text-xs font-medium text-[#0F172A] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Gerenciar
            </button>
          </div>

          {data.lowStockProducts.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-10 text-center">
              <p className="text-sm font-medium text-slate-700">Estoque equilibrado</p>
              <p className="text-xs text-slate-500 mt-1">
                Todos os produtos ativos estão acima do nível mínimo.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#F1F5F9] flex-1">
              {data.lowStockProducts.map((p) => (
                <li key={p.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#0F172A] truncate">{p.name}</div>
                    <div className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
                      <span className="font-mono">{p.sku}</span>
                      <span aria-hidden="true">·</span>
                      <span>Mín. {p.minStock} {p.unit}</span>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div
                      className={`font-mono text-sm font-semibold tabular-nums ${
                        p.stockQuantity === 0 ? 'text-red-700' : 'text-amber-700'
                      }`}
                    >
                      {p.stockQuantity} {p.unit}
                    </div>
                    <div
                      className={`text-[11px] font-medium flex items-center justify-end gap-1 ${
                        p.stockQuantity === 0 ? 'text-red-700' : 'text-amber-700'
                      }`}
                    >
                      <AlertTriangle className="w-3 h-3" strokeWidth={2} />
                      <span>{p.stockQuantity === 0 ? 'Esgotado' : 'Baixo'}</span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {/* Pending payables/receivables strip */}
          <div className="mt-4 pt-4 border-t border-[#E4E7EC] grid grid-cols-2 gap-4">
            <div>
              <div className="text-[11px] text-slate-500">Contas a pagar</div>
              <div className="font-mono text-sm font-semibold text-red-700 tabular-nums mt-0.5">
                {formatMoney(data.pendingPayables, currency)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">A receber</div>
              <div className="font-mono text-sm font-semibold text-emerald-700 tabular-nums mt-0.5">
                {formatMoney(data.pendingReceivables, currency)}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Recent sales table */}
      <div className="bg-white border border-[#E4E7EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 flex items-center justify-between gap-4 border-b border-[#E4E7EC]">
          <div>
            <h2 className="font-display text-base font-semibold text-[#0F172A]">
              Últimas vendas
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Movimentos mais recentes registrados no ponto de venda
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('sales')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F172A] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Ver histórico</span>
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={2} />
          </button>
        </div>

        {data.recentSales.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm text-slate-600">Nenhuma venda registrada ainda.</p>
            <button
              type="button"
              onClick={() => onNavigate('pos')}
              className="mt-3 px-4 py-2 text-xs font-medium text-white bg-[#0F172A] hover:bg-[#1E293B] rounded-lg transition-colors cursor-pointer"
            >
              Registrar primeira venda
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#F8F9FB] text-left text-xs font-medium text-slate-500 border-b border-[#E4E7EC]">
                  <th className="py-2.5 px-6">Pedido</th>
                  <th className="py-2.5 px-4">Cliente</th>
                  <th className="py-2.5 px-4">Pagamento</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4">Data</th>
                  <th className="py-2.5 px-6 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {data.recentSales.map((s) => (
                  <tr key={s.id} className="hover:bg-[#F8F9FB] transition-colors">
                    <td className="py-2.5 px-6 font-mono text-xs font-medium text-[#0F172A]">
                      {s.saleNumber}
                    </td>
                    <td className="py-2.5 px-4 text-slate-700">{s.customerName}</td>
                    <td className="py-2.5 px-4 text-slate-600 text-xs">
                      {PAYMENT_METHOD_SHORT[s.paymentMethod]}
                    </td>
                    <td className="py-2.5 px-4 text-xs font-medium">
                      <span
                        className={
                          s.status === 'concluida' ? 'text-emerald-700' : 'text-red-700'
                        }
                      >
                        {s.status === 'concluida' ? 'Concluída' : 'Cancelada'}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-xs text-slate-500 tabular-nums">
                      {formatDateTime(s.saleDate)}
                    </td>
                    <td
                      className={`py-2.5 px-6 text-right font-mono font-medium tabular-nums ${
                        s.status === 'cancelada'
                          ? 'text-slate-400 line-through'
                          : 'text-[#0F172A]'
                      }`}
                    >
                      {formatMoney(s.total, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
