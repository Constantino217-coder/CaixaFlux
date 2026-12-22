import { useState } from 'react';
import { CheckCircle2, EyeOff, Lock } from 'lucide-react';
import type { CashClosure, CompanyRole, CurrencyCode } from '../shared/types';
import { formatDateTime, formatMoney } from '../shared/types';

interface CashClosuresViewProps {
  closures: CashClosure[];
  currentShiftStart: string | null;
  userRole: CompanyRole;
  loading: boolean;
  currency: CurrencyCode;
  onCreateClosure: (payload: {
    shiftLabel: string;
    openingFloat: number;
    countedCash: number;
    countedMulticaixa: number;
    countedTransfer: number;
    countedCard: number;
    notes?: string;
  }) => Promise<CashClosure>;
}

const SHIFT_OPTIONS = ['Manhã', 'Tarde', 'Noite', 'Integral'];

export function CashClosuresView({
  closures,
  currentShiftStart,
  userRole,
  loading,
  currency,
  onCreateClosure,
}: CashClosuresViewProps) {
  const [shiftLabel, setShiftLabel] = useState('Integral');
  const [openingFloat, setOpeningFloat] = useState('');
  const [countedCash, setCountedCash] = useState('');
  const [countedMulticaixa, setCountedMulticaixa] = useState('');
  const [countedTransfer, setCountedTransfer] = useState('');
  const [countedCard, setCountedCard] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [latestResult, setLatestResult] = useState<CashClosure | null>(null);

  const isManager = userRole === 'owner' || userRole === 'manager';

  const parseAmount = (raw: string) => {
    const n = Number(raw.replace(',', '.'));
    return Number.isFinite(n) && n >= 0 ? n : 0;
  };

  const declaredTotal =
    parseAmount(countedCash) +
    parseAmount(countedMulticaixa) +
    parseAmount(countedTransfer) +
    parseAmount(countedCard);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const created = await onCreateClosure({
        shiftLabel,
        openingFloat: parseAmount(openingFloat),
        countedCash: parseAmount(countedCash),
        countedMulticaixa: parseAmount(countedMulticaixa),
        countedTransfer: parseAmount(countedTransfer),
        countedCard: parseAmount(countedCard),
        notes: notes.trim() || undefined,
      });
      setLatestResult(created);
      setOpeningFloat('');
      setCountedCash('');
      setCountedMulticaixa('');
      setCountedTransfer('');
      setCountedCard('');
      setNotes('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao registar fecho de caixa.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Blind close form + immediate result */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-6 bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-4"
        >
          <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#E4E7EC]">
            <div>
              <h2 className="font-display text-base font-semibold text-[#0F172A]">
                Novo fecho de caixa cego
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {currentShiftStart
                  ? `Contabiliza vendas desde ${formatDateTime(currentShiftStart)}.`
                  : 'Primeiro fecho: contabiliza todas as vendas concluídas até agora.'}
              </p>
            </div>
            <EyeOff className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
          </div>

          <p className="text-xs text-slate-600 bg-[#F8F9FB] border border-[#E4E7EC] rounded-lg px-3 py-2.5 leading-relaxed">
            Informe exatamente os valores contados fisicamente na gaveta e nos terminais TPA.
            Os totais esperados pelo sistema só são revelados após confirmar o encerramento.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Turno</label>
              <select
                value={shiftLabel}
                onChange={(e) => setShiftLabel(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-lg"
              >
                {SHIFT_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Fundo de troco inicial ({currency})
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={openingFloat}
                onChange={(e) => setOpeningFloat(e.target.value)}
                placeholder="0,00"
                className="w-full px-3 py-2 text-sm font-mono border border-[#D0D5DD] rounded-lg tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Dinheiro contado na gaveta ({currency})
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={countedCash}
                onChange={(e) => setCountedCash(e.target.value)}
                placeholder="0,00"
                className="w-full px-3 py-2 text-sm font-mono border border-[#D0D5DD] rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Multicaixa / TPA apurado ({currency})
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={countedMulticaixa}
                onChange={(e) => setCountedMulticaixa(e.target.value)}
                placeholder="0,00"
                className="w-full px-3 py-2 text-sm font-mono border border-[#D0D5DD] rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Transferências / PIX ({currency})
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={countedTransfer}
                onChange={(e) => setCountedTransfer(e.target.value)}
                placeholder="0,00"
                className="w-full px-3 py-2 text-sm font-mono border border-[#D0D5DD] rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Cartões crédito / débito ({currency})
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={countedCard}
                onChange={(e) => setCountedCard(e.target.value)}
                placeholder="0,00"
                className="w-full px-3 py-2 text-sm font-mono border border-[#D0D5DD] rounded-lg tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Observações do turno (opcional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex.: retirada de caixa, ocorrência no TPA..."
              className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-lg"
            />
          </div>

          <div className="pt-3 border-t border-[#E4E7EC] flex items-center justify-between text-sm">
            <span className="text-slate-600">Total declarado</span>
            <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
              {formatMoney(declaredTotal, currency)}
            </span>
          </div>

          {error && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#0F172A] hover:bg-[#1E293B] disabled:opacity-60 rounded-lg cursor-pointer"
          >
            {submitting ? 'Registando fecho...' : 'Confirmar fecho cego'}
          </button>
        </form>

        {/* Result panel */}
        <div className="lg:col-span-6 bg-white border border-[#E4E7EC] rounded-xl p-6">
          {latestResult ? (
            <div className="space-y-4">
              <div className="flex items-start gap-2.5 pb-3 border-b border-[#E4E7EC]">
                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-display text-base font-semibold text-[#0F172A]">
                    Fecho do turno {latestResult.shiftLabel} registado
                  </h3>
                  <p className="text-xs text-slate-500">
                    {latestResult.salesCount} venda(s) concluída(s) · Fechado por{' '}
                    {latestResult.closedByName}
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-left text-slate-500 border-b border-[#E4E7EC]">
                      <th className="py-2">Meio</th>
                      <th className="py-2 text-right">Declarado</th>
                      <th className="py-2 text-right">Esperado</th>
                      <th className="py-2 text-right">Diferença</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9] font-mono tabular-nums">
                    {(
                      [
                        ['Dinheiro (+ troco)', latestResult.countedCash, latestResult.expectedCash ?? 0],
                        ['Multicaixa / TPA', latestResult.countedMulticaixa, latestResult.expectedMulticaixa ?? 0],
                        ['Transferência / PIX', latestResult.countedTransfer, latestResult.expectedTransfer ?? 0],
                        ['Cartões', latestResult.countedCard, latestResult.expectedCard ?? 0],
                      ] as const
                    ).map(([label, counted, expected]) => {
                      const diff = counted - expected;
                      return (
                        <tr key={label}>
                          <td className="py-2 font-sans text-slate-700">{label}</td>
                          <td className="py-2 text-right text-[#0F172A]">
                            {formatMoney(counted, currency)}
                          </td>
                          <td className="py-2 text-right text-slate-600">
                            {formatMoney(expected, currency)}
                          </td>
                          <td
                            className={`py-2 text-right font-semibold ${
                              Math.abs(diff) < 0.01
                                ? 'text-emerald-700'
                                : diff < 0
                                ? 'text-red-700'
                                : 'text-amber-700'
                            }`}
                          >
                            {diff > 0 ? `+${formatMoney(diff, currency)}` : formatMoney(diff, currency)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-[#E4E7EC] font-mono font-semibold text-sm tabular-nums">
                      <td className="pt-3 font-sans text-[#0F172A]">Total</td>
                      <td className="pt-3 text-right text-[#0F172A]">
                        {formatMoney(latestResult.totalCounted, currency)}
                      </td>
                      <td className="pt-3 text-right text-slate-700">
                        {formatMoney(latestResult.totalExpected ?? 0, currency)}
                      </td>
                      <td
                        className={`pt-3 text-right ${
                          Math.abs(latestResult.difference ?? 0) < 0.01
                            ? 'text-emerald-700'
                            : (latestResult.difference ?? 0) < 0
                            ? 'text-red-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {(latestResult.difference ?? 0) > 0
                          ? `+${formatMoney(latestResult.difference ?? 0, currency)}`
                          : formatMoney(latestResult.difference ?? 0, currency)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          ) : (
            <div className="py-12 text-center space-y-2">
              <Lock className="w-6 h-6 text-slate-300 mx-auto" />
              <h3 className="font-display text-sm font-semibold text-[#0F172A]">
                Conferência protegida
              </h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
                Para garantir auditoria rigorosa, o resumo comparativo entre o valor declarado e o
                valor registado no sistema aparece aqui apenas após confirmar o fecho ao lado.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* History */}
      <div className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E4E7EC]">
          <h3 className="font-display text-base font-semibold text-[#0F172A]">
            Histórico de fechos de caixa
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {isManager
              ? 'Auditoria completa de quebras e sobras por turno.'
              : 'Registo dos fechos enviados. As divergências ficam visíveis apenas para gestores e proprietários.'}
          </p>
        </div>

        {loading && closures.length === 0 ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-10 bg-slate-100 rounded animate-pulse" />
            ))}
          </div>
        ) : closures.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Nenhum fecho de caixa registado ainda.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#F8F9FB] text-left text-xs font-medium text-slate-500 border-b border-[#E4E7EC]">
                  <th className="py-2.5 px-6">Data</th>
                  <th className="py-2.5 px-4">Turno / Operador</th>
                  <th className="py-2.5 px-4 text-right">Vendas</th>
                  <th className="py-2.5 px-4 text-right">Declarado</th>
                  {isManager && <th className="py-2.5 px-4 text-right">Esperado</th>}
                  {isManager && <th className="py-2.5 px-6 text-right">Diferença</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {closures.map((c) => {
                  const diff = c.difference ?? 0;
                  return (
                    <tr key={c.id} className="hover:bg-[#F8F9FB]">
                      <td className="py-2.5 px-6 font-mono text-xs text-slate-500 whitespace-nowrap">
                        {formatDateTime(c.periodEnd)}
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="text-xs font-medium text-[#0F172A]">{c.shiftLabel}</div>
                        <div className="text-[11px] text-slate-500">
                          {c.closedByName}
                          {c.notes ? ` · ${c.notes}` : ''}
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-xs text-slate-700 tabular-nums">
                        {c.salesCount}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-xs font-medium text-[#0F172A] tabular-nums">
                        {formatMoney(c.totalCounted, currency)}
                      </td>
                      {isManager && (
                        <td className="py-2.5 px-4 text-right font-mono text-xs text-slate-600 tabular-nums">
                          {formatMoney(c.totalExpected ?? 0, currency)}
                        </td>
                      )}
                      {isManager && (
                        <td
                          className={`py-2.5 px-6 text-right font-mono text-xs font-semibold tabular-nums ${
                            Math.abs(diff) < 0.01
                              ? 'text-emerald-700'
                              : diff < 0
                              ? 'text-red-700'
                              : 'text-amber-700'
                          }`}
                        >
                          {diff > 0 ? `+${formatMoney(diff, currency)}` : formatMoney(diff, currency)}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
