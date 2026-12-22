import { useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import type { CompanyRole, ExchangeRate } from '../shared/types';
import { formatDateShort, formatDateTime, formatMoney } from '../shared/types';

interface ExchangeRatesPanelProps {
  latest: ExchangeRate | null;
  history: ExchangeRate[];
  userRole: CompanyRole;
  onSaveRate: (payload: {
    usdToAoa: number;
    eurToAoa: number;
    notes?: string;
  }) => Promise<void>;
}

export function ExchangeRatesPanel({
  latest,
  history,
  userRole,
  onSaveRate,
}: ExchangeRatesPanelProps) {
  const [usdInput, setUsdInput] = useState(latest ? String(latest.usdToAoa) : '');
  const [eurInput, setEurInput] = useState(latest ? String(latest.eurToAoa) : '');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Quick converter state
  const [calcAmount, setCalcAmount] = useState('100');
  const [calcFrom, setCalcFrom] = useState<'USD' | 'EUR' | 'AOA'>('USD');

  const canEdit = userRole === 'owner' || userRole === 'manager';

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const usd = Number(usdInput.replace(',', '.'));
    const eur = Number(eurInput.replace(',', '.'));
    if (!Number.isFinite(usd) || usd <= 0 || !Number.isFinite(eur) || eur <= 0) {
      setError('Informe valores positivos válidos para USD e EUR.');
      return;
    }
    setSaving(true);
    try {
      await onSaveRate({
        usdToAoa: usd,
        eurToAoa: eur,
        notes: notes.trim() || undefined,
      });
      setNotes('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao atualizar câmbio.');
    } finally {
      setSaving(false);
    }
  };

  const amountNum = Number(calcAmount.replace(',', '.')) || 0;
  const usdRate = latest?.usdToAoa ?? 0;
  const eurRate = latest?.eurToAoa ?? 0;

  let convertedAoa = 0;
  let convertedUsd = 0;
  let convertedEur = 0;
  if (latest && usdRate > 0 && eurRate > 0) {
    if (calcFrom === 'USD') {
      convertedUsd = amountNum;
      convertedAoa = amountNum * usdRate;
      convertedEur = convertedAoa / eurRate;
    } else if (calcFrom === 'EUR') {
      convertedEur = amountNum;
      convertedAoa = amountNum * eurRate;
      convertedUsd = convertedAoa / usdRate;
    } else {
      convertedAoa = amountNum;
      convertedUsd = amountNum / usdRate;
      convertedEur = amountNum / eurRate;
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Daily rate form */}
        <form
          onSubmit={handleSave}
          className="lg:col-span-6 bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-4"
        >
          <div className="pb-3 border-b border-[#E4E7EC]">
            <h3 className="font-display text-base font-semibold text-[#0F172A]">
              Taxa de câmbio diária (AOA ↔ USD / EUR)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Define o câmbio de referência usado no PDV para exibir equivalentes em USD e EUR.
            </p>
          </div>

          {latest && (
            <div className="grid grid-cols-2 gap-3 p-3.5 bg-[#F8F9FB] border border-[#E4E7EC] rounded-lg">
              <div>
                <div className="text-[11px] text-slate-500">1 USD em Kwanzas</div>
                <div className="font-mono text-base font-semibold text-[#0F172A] tabular-nums">
                  {formatMoney(latest.usdToAoa, 'AOA')}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">1 EUR em Kwanzas</div>
                <div className="font-mono text-base font-semibold text-[#0F172A] tabular-nums">
                  {formatMoney(latest.eurToAoa, 'AOA')}
                </div>
              </div>
              <div className="col-span-2 text-[11px] text-slate-500">
                Última atualização: {formatDateShort(latest.rateDate)}
                {latest.notes ? ` · ${latest.notes}` : ''}
              </div>
            </div>
          )}

          {canEdit ? (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    1 USD = ? AOA
                  </label>
                  <input
                    type="number"
                    required
                    min="0.01"
                    step="0.01"
                    value={usdInput}
                    onChange={(e) => setUsdInput(e.target.value)}
                    placeholder="Ex.: 920.00"
                    className="w-full px-3 py-2 text-sm font-mono border border-[#D0D5DD] rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    1 EUR = ? AOA
                  </label>
                  <input
                    type="number"
                    required
                    min="0.01"
                    step="0.01"
                    value={eurInput}
                    onChange={(e) => setEurInput(e.target.value)}
                    placeholder="Ex.: 1005.00"
                    className="w-full px-3 py-2 text-sm font-mono border border-[#D0D5DD] rounded-lg tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Fonte / Observação (opcional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ex.: Taxa BNA / banco comercial"
                  className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-lg"
                />
              </div>

              {error && (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={saving}
                className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#0F172A] hover:bg-[#1E293B] disabled:opacity-60 rounded-lg cursor-pointer"
              >
                {saving ? 'Atualizando...' : 'Salvar taxa do dia'}
              </button>
            </>
          ) : (
            <p className="text-xs text-slate-500">
              Apenas proprietários e gestores podem alterar a taxa de câmbio diária.
            </p>
          )}
        </form>

        {/* Quick converter */}
        <div className="lg:col-span-6 bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-[#E4E7EC]">
            <ArrowLeftRight className="w-4 h-4 text-slate-500" />
            <h3 className="font-display text-base font-semibold text-[#0F172A]">
              Conversor rápido
            </h3>
          </div>

          {!latest ? (
            <p className="text-sm text-slate-500 py-8 text-center">
              Defina uma taxa de câmbio ao lado para ativar o conversor e os equivalentes no PDV.
            </p>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Valor</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={calcAmount}
                    onChange={(e) => setCalcAmount(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#D0D5DD] rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Moeda</label>
                  <select
                    value={calcFrom}
                    onChange={(e) => setCalcFrom(e.target.value as 'USD' | 'EUR' | 'AOA')}
                    className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#D0D5DD] rounded-lg"
                  >
                    <option value="USD">USD</option>
                    <option value="EUR">EUR</option>
                    <option value="AOA">AOA</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2 pt-2">
                <div className="flex items-center justify-between p-3 bg-[#F8F9FB] border border-[#E4E7EC] rounded-lg text-sm">
                  <span className="text-slate-600">Kwanzas (AOA)</span>
                  <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                    {formatMoney(convertedAoa, 'AOA')}
                  </span>
                </div>
                <div className="flex items-center justify-between p-3 bg-[#F8F9FB] border border-[#E4E7EC] rounded-lg text-sm">
                  <span className="text-slate-600">Dólares (USD)</span>
                  <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                    {formatMoney(convertedUsd, 'USD')}
                  </span>
                </div>
                <div className="flex items-center justify-between p-3 bg-[#F8F9FB] border border-[#E4E7EC] rounded-lg text-sm">
                  <span className="text-slate-600">Euros (EUR)</span>
                  <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                    {formatMoney(convertedEur, 'EUR')}
                  </span>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* History */}
      <div className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E4E7EC]">
          <h3 className="font-display text-base font-semibold text-[#0F172A]">
            Histórico de taxas registadas
          </h3>
        </div>
        {history.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Nenhuma taxa de câmbio registada ainda.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#F8F9FB] text-left text-xs font-medium text-slate-500 border-b border-[#E4E7EC]">
                  <th className="py-2.5 px-6">Atualizado em</th>
                  <th className="py-2.5 px-4 text-right">USD → AOA</th>
                  <th className="py-2.5 px-4 text-right">EUR → AOA</th>
                  <th className="py-2.5 px-6">Observação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {history.map((r) => (
                  <tr key={r.id} className="hover:bg-[#F8F9FB]">
                    <td className="py-2.5 px-6 font-mono text-xs text-slate-500 whitespace-nowrap">
                      {formatDateTime(r.createdAt)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-xs font-medium text-[#0F172A] tabular-nums">
                      {formatMoney(r.usdToAoa, 'AOA')}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-xs font-medium text-[#0F172A] tabular-nums">
                      {formatMoney(r.eurToAoa, 'AOA')}
                    </td>
                    <td className="py-2.5 px-6 text-xs text-slate-600">{r.notes || '—'}</td>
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
