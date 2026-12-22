import { Download, Printer } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { CurrencyCode, ReportData } from '../shared/types';
import { exportToCsv, formatMoney } from '../shared/types';

interface ReportsViewProps {
  report: ReportData | null;
  loading: boolean;
  periodDays: number;
  currency: CurrencyCode;
  onChangePeriod: (days: number) => void;
}

export function ReportsView({
  report,
  loading,
  periodDays,
  currency,
  onChangePeriod,
}: ReportsViewProps) {
  const handleExportDre = () => {
    if (!report) return;
    exportToCsv(
      `dre-${periodDays}d-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Linha', 'Valor'],
      [
        ['(+) Receita Bruta de Vendas', report.grossRevenue.toFixed(2).replace('.', ',')],
        ['(-) Descontos Concedidos', (-report.discounts).toFixed(2).replace('.', ',')],
        ['(=) Receita Líquida de Vendas', report.netRevenue.toFixed(2).replace('.', ',')],
        ['(-) Custo das Mercadorias Vendidas (CMV)', (-report.costOfGoodsSold).toFixed(2).replace('.', ',')],
        ['(=) Lucro Bruto', report.grossProfit.toFixed(2).replace('.', ',')],
        ['Margem Bruta (%)', report.grossMarginPct.toFixed(2).replace('.', ',')],
        ['(+) Outras Receitas', report.extraRevenues.toFixed(2).replace('.', ',')],
        ['(-) Despesas Operacionais', (-report.operatingExpenses).toFixed(2).replace('.', ',')],
        ['(=) Lucro Líquido do Período', report.netProfit.toFixed(2).replace('.', ',')],
        ['Margem Líquida (%)', report.netMarginPct.toFixed(2).replace('.', ',')],
      ],
    );
  };

  const handleExportTopProducts = () => {
    if (!report) return;
    exportToCsv(
      `produtos-vendidos-${periodDays}d-${new Date().toISOString().slice(0, 10)}.csv`,
      ['SKU', 'Produto', 'Qtd. Vendida', 'Receita', 'Custo (CMV)', 'Lucro', 'Margem %'],
      report.topProducts.map((p) => {
        const margin = p.revenue > 0 ? (p.profit / p.revenue) * 100 : 0;
        return [
          p.productSku,
          p.productName,
          p.quantitySold,
          p.revenue.toFixed(2).replace('.', ','),
          p.cost.toFixed(2).replace('.', ','),
          p.profit.toFixed(2).replace('.', ','),
          margin.toFixed(1).replace('.', ','),
        ];
      }),
    );
  };

  return (
    <div className="space-y-6">
      {/* Period & Export toolbar */}
      <div className="bg-white border border-[#E4E7EC] rounded-lg p-4 flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {[
            [7, '7 dias'],
            [30, '30 dias'],
            [90, '90 dias'],
            [365, '12 meses'],
          ].map(([days, label]) => (
            <button
              key={days}
              type="button"
              onClick={() => onChangePeriod(Number(days))}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                periodDays === Number(days)
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-slate-600 hover:text-[#0F172A]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportDre}
            disabled={!report}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0F172A] bg-white border border-[#D0D5DD] hover:bg-slate-50 disabled:opacity-50 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>DRE (CSV)</span>
          </button>
          <button
            type="button"
            onClick={handleExportTopProducts}
            disabled={!report || report.topProducts.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0F172A] bg-white border border-[#D0D5DD] hover:bg-slate-50 disabled:opacity-50 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Ranking Produtos (CSV)</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-[#0F172A] hover:bg-[#1E293B] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Imprimir</span>
          </button>
        </div>
      </div>

      {loading && !report ? (
        <div className="space-y-4">
          <div className="h-64 bg-white border border-[#E4E7EC] rounded-lg animate-pulse" />
          <div className="h-72 bg-white border border-[#E4E7EC] rounded-lg animate-pulse" />
        </div>
      ) : !report ? null : (
        <>
          {/* DRE + Period Summary split */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-6 bg-white border border-[#E4E7EC] rounded-lg p-6">
              <div className="pb-4 border-b border-[#E4E7EC]">
                <h2 className="font-display text-base font-semibold text-[#0F172A]">
                  DRE Gerencial Simplificado
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Demonstrativo de resultado dos últimos {periodDays} dias
                </p>
              </div>

              <div className="divide-y divide-[#F1F5F9] text-sm mt-2">
                <div className="py-2.5 flex justify-between gap-4">
                  <span className="text-slate-700">(+) Receita bruta de vendas</span>
                  <span className="font-mono tabular-nums text-[#0F172A]">
                    {formatMoney(report.grossRevenue, currency)}
                  </span>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <span className="text-slate-600">(−) Descontos concedidos</span>
                  <span className="font-mono tabular-nums text-red-700">
                    − {formatMoney(report.discounts, currency)}
                  </span>
                </div>
                <div className="py-2.5 flex justify-between gap-4 font-semibold bg-[#F8F9FB] px-3 -mx-3 rounded">
                  <span className="text-[#0F172A]">(=) Receita líquida de vendas</span>
                  <span className="font-mono tabular-nums text-[#0F172A]">
                    {formatMoney(report.netRevenue, currency)}
                  </span>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <span className="text-slate-600">(−) Custo das mercadorias (CMV)</span>
                  <span className="font-mono tabular-nums text-red-700">
                    − {formatMoney(report.costOfGoodsSold, currency)}
                  </span>
                </div>
                <div className="py-2.5 flex justify-between gap-4 font-semibold bg-[#F8F9FB] px-3 -mx-3 rounded">
                  <span className="text-[#0F172A]">
                    (=) Lucro bruto{' '}
                    <span className="text-xs font-mono font-normal text-slate-500 ml-1">
                      ({report.grossMarginPct.toFixed(1)}%)
                    </span>
                  </span>
                  <span
                    className={`font-mono tabular-nums ${
                      report.grossProfit >= 0 ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {formatMoney(report.grossProfit, currency)}
                  </span>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <span className="text-slate-600">(+) Outras receitas operacionais</span>
                  <span className="font-mono tabular-nums text-emerald-700">
                    + {formatMoney(report.extraRevenues, currency)}
                  </span>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <span className="text-slate-600">(−) Despesas operacionais pagas</span>
                  <span className="font-mono tabular-nums text-red-700">
                    − {formatMoney(report.operatingExpenses, currency)}
                  </span>
                </div>
                <div className="py-3.5 flex justify-between gap-4 text-base font-semibold bg-[#0F172A] text-white px-4 -mx-3 rounded-lg mt-2">
                  <span>
                    (=) Resultado líquido{' '}
                    <span className="text-xs font-mono font-normal text-slate-300 ml-1">
                      ({report.netMarginPct.toFixed(1)}%)
                    </span>
                  </span>
                  <span className="font-mono tabular-nums">
                    {formatMoney(report.netProfit, currency)}
                  </span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 bg-white border border-[#E4E7EC] rounded-lg p-6 flex flex-col">
              <div className="pb-4 border-b border-[#E4E7EC]">
                <h2 className="font-display text-base font-semibold text-[#0F172A]">
                  Receita, CMV e lucro líquido
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Evolução no período selecionado
                </p>
              </div>
              <div className="flex-1 min-h-[260px] mt-4">
                <ResponsiveContainer width="100%" height={270}>
                  <ComposedChart
                    data={report.seriesByDay}
                    margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E4E7EC" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'IBM Plex Mono' }}
                      tickLine={false}
                      axisLine={{ stroke: '#E4E7EC' }}
                      minTickGap={20}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'IBM Plex Mono' }}
                      tickLine={false}
                      axisLine={false}
                      width={64}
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
                      formatter={(val: unknown, name: unknown) => [
                        formatMoney(Number(val), currency),
                        name === 'receita'
                          ? 'Receita'
                          : name === 'cmv'
                          ? 'CMV'
                          : name === 'despesas'
                          ? 'Despesas'
                          : 'Lucro líquido',
                      ]}
                    />
                    <Bar dataKey="receita" fill="#0F766E" radius={[3, 3, 0, 0]} maxBarSize={24} />
                    <Bar dataKey="despesas" fill="#DC2626" radius={[3, 3, 0, 0]} maxBarSize={24} />
                    <Line
                      type="monotone"
                      dataKey="lucro"
                      stroke="#0F172A"
                      strokeWidth={2}
                      dot={false}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-3 pt-3 border-t border-[#F1F5F9] grid grid-cols-3 gap-4 text-xs">
                <div>
                  <div className="text-slate-500">Vendas válidas</div>
                  <div className="font-mono font-semibold text-[#0F172A] tabular-nums mt-0.5">
                    {report.salesCount}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Ticket médio</div>
                  <div className="font-mono font-semibold text-[#0F172A] tabular-nums mt-0.5">
                    {formatMoney(report.averageTicket, currency)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Canceladas</div>
                  <div className="font-mono font-semibold text-red-700 tabular-nums mt-0.5">
                    {report.cancelledCount}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Breakdowns row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-6 bg-white border border-[#E4E7EC] rounded-lg p-6">
              <h2 className="font-display text-base font-semibold text-[#0F172A]">
                Despesas por categoria
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 mb-4">
                Onde saíram os pagamentos no período
              </p>
              {report.byExpenseCategory.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-500">
                  Nenhuma despesa paga no período.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart
                    data={report.byExpenseCategory}
                    layout="vertical"
                    margin={{ top: 0, right: 16, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E4E7EC" horizontal={false} />
                    <XAxis
                      type="number"
                      tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'IBM Plex Mono' }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="category"
                      width={120}
                      tick={{ fontSize: 11, fill: '#334155' }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#E4E7EC',
                        borderRadius: 8,
                        fontSize: 12,
                        fontFamily: 'IBM Plex Mono',
                      }}
                      formatter={(v: unknown) => [formatMoney(Number(v), currency), 'Total']}
                    />
                    <Bar dataKey="total" fill="#B91C1C" radius={[0, 3, 3, 0]} maxBarSize={20} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="lg:col-span-6 bg-white border border-[#E4E7EC] rounded-lg p-6">
              <h2 className="font-display text-base font-semibold text-[#0F172A]">
                Vendas por forma de pagamento
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 mb-4">
                Distribuição do faturamento nos últimos {periodDays} dias
              </p>
              {report.byPaymentMethod.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-500">
                  Sem vendas no período.
                </div>
              ) : (
                <div className="space-y-4">
                  {report.byPaymentMethod.map((pm) => {
                    const share = report.netRevenue > 0 ? (pm.total / report.netRevenue) * 100 : 0;
                    return (
                      <div key={pm.method}>
                        <div className="flex items-center justify-between text-sm mb-1.5">
                          <span className="font-medium text-[#0F172A]">
                            {pm.label}{' '}
                            <span className="text-xs text-slate-500 font-normal">
                              · {pm.count} pedido(s)
                            </span>
                          </span>
                          <span className="font-mono text-xs font-medium text-[#0F172A] tabular-nums">
                            {formatMoney(pm.total, currency)}{' '}
                            <span className="text-slate-500">({share.toFixed(1)}%)</span>
                          </span>
                        </div>
                        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#0F172A] rounded-full"
                            style={{ width: `${Math.min(100, share)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {report.byProductCategory.length > 0 && (
                <div className="mt-6 pt-5 border-t border-[#E4E7EC]">
                  <h3 className="text-xs font-semibold text-slate-700 mb-3">
                    Por categoria de produto
                  </h3>
                  <div className="divide-y divide-[#F1F5F9] text-xs">
                    {report.byProductCategory.map((cat) => (
                      <div key={cat.category} className="py-2 flex justify-between">
                        <span className="text-slate-700">
                          {cat.category} · {cat.quantity} un
                        </span>
                        <span className="font-mono font-medium text-[#0F172A] tabular-nums">
                          {formatMoney(cat.revenue, currency)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Top Products Table */}
          <div className="bg-white border border-[#E4E7EC] rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E4E7EC]">
              <h2 className="font-display text-base font-semibold text-[#0F172A]">
                Produtos mais vendidos no período
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Ordenados por receita total gerada
              </p>
            </div>
            {report.topProducts.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                Nenhuma venda registrada neste período.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-[#F8F9FB] text-left text-xs font-medium text-slate-500 border-b border-[#E4E7EC]">
                      <th className="py-2.5 px-6">SKU</th>
                      <th className="py-2.5 px-4">Produto</th>
                      <th className="py-2.5 px-4 text-right">Qtd.</th>
                      <th className="py-2.5 px-4 text-right">Receita</th>
                      <th className="py-2.5 px-4 text-right">CMV</th>
                      <th className="py-2.5 px-4 text-right">Lucro bruto</th>
                      <th className="py-2.5 px-6 text-right">Margem</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {report.topProducts.map((p) => {
                      const margin = p.revenue > 0 ? (p.profit / p.revenue) * 100 : 0;
                      return (
                        <tr key={`${p.productSku}-${p.productName}`} className="hover:bg-[#F8F9FB]">
                          <td className="py-2.5 px-6 font-mono text-xs text-slate-500">
                            {p.productSku}
                          </td>
                          <td className="py-2.5 px-4 font-medium text-[#0F172A]">
                            {p.productName}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                            {p.quantitySold}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#0F172A]">
                            {formatMoney(p.revenue, currency)}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600">
                            {formatMoney(p.cost, currency)}
                          </td>
                          <td
                            className={`py-2.5 px-4 text-right font-mono font-medium tabular-nums ${
                              p.profit >= 0 ? 'text-emerald-700' : 'text-red-700'
                            }`}
                          >
                            {formatMoney(p.profit, currency)}
                          </td>
                          <td className="py-2.5 px-6 text-right font-mono text-xs tabular-nums text-slate-700">
                            {margin.toFixed(1)}%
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
    </div>
  );
}
