import { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Clock,
  FileText,
  X,
  XCircle,
} from 'lucide-react';
import { ReceiptPreviewModal } from './ReceiptPreviewModal';
import type { AdminOverview, SubscriptionPayment } from '../shared/types';
import {
  SUBSCRIPTION_PLANS,
  formatDateShort,
  formatDateTime,
  formatMoney,
} from '../shared/types';

interface AdminViewProps {
  overview: AdminOverview | null;
  loading: boolean;
  onReviewPayment: (
    paymentId: number,
    action: 'confirmado' | 'rejeitado',
    rejectionReason?: string,
  ) => Promise<void>;
  onToggleCompanyStatus: (companyId: number, action: 'suspender' | 'reativar') => Promise<void>;
  onBack?: () => void;
}

export function AdminView({
  overview,
  loading,
  onReviewPayment,
  onToggleCompanyStatus,
  onBack,
}: AdminViewProps) {
  const [rejectTarget, setRejectTarget] = useState<SubscriptionPayment | null>(null);
  const [previewPayment, setPreviewPayment] = useState<SubscriptionPayment | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleConfirm = async (paymentId: number) => {
    setError(null);
    setBusyId(paymentId);
    try {
      await onReviewPayment(paymentId, 'confirmado');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao confirmar pagamento.');
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    setError(null);
    setBusyId(rejectTarget.id);
    try {
      await onReviewPayment(
        rejectTarget.id,
        'rejeitado',
        rejectionReason.trim() || 'Referência não localizada no extrato bancário.',
      );
      setRejectTarget(null);
      setRejectionReason('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao rejeitar pagamento.');
    } finally {
      setBusyId(null);
    }
  };

  if (loading && !overview) {
    return (
      <div className="space-y-4">
        <div className="h-24 bg-white border border-[#E4E7EC] rounded-lg animate-pulse" />
        <div className="h-64 bg-white border border-[#E4E7EC] rounded-lg animate-pulse" />
      </div>
    );
  }

  if (!overview) return null;

  return (
    <div className="space-y-6">
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#0F172A] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Voltar</span>
        </button>
      )}

      {/* Admin KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E4E7EC] rounded-lg px-5 py-4">
          <div className="text-xs font-medium text-slate-500">Pagamentos pendentes</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-amber-700 tabular-nums">
            {overview.pendingCount}
          </div>
        </div>
        <div className="bg-white border border-[#E4E7EC] rounded-lg px-5 py-4">
          <div className="text-xs font-medium text-slate-500">Empresas ativas</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
            {overview.activeCompaniesCount}
          </div>
        </div>
        <div className="bg-white border border-[#E4E7EC] rounded-lg px-5 py-4">
          <div className="text-xs font-medium text-slate-500">Total de empresas</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-[#0F172A] tabular-nums">
            {overview.companies.length}
          </div>
        </div>
        <div className="bg-white border border-[#E4E7EC] rounded-lg px-5 py-4">
          <div className="text-xs font-medium text-slate-500">Receita confirmada</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-[#0F172A] tabular-nums">
            {formatMoney(overview.confirmedRevenueAOA, 'AOA')}
          </div>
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

      {/* Payments table */}
      <div className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E4E7EC]">
          <h2 className="font-display text-base font-semibold text-[#0F172A]">
            Confirmação de pagamentos (Multicaixa e Transferência)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            As assinaturas só ficam ativas por 30 dias após a confirmação manual abaixo.
          </p>
        </div>

        {overview.payments.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Nenhum comprovativo de pagamento enviado até ao momento.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#F8F9FB] text-left text-xs font-medium text-slate-500 border-b border-[#E4E7EC]">
                  <th className="py-2.5 px-6">Data</th>
                  <th className="py-2.5 px-4">Empresa</th>
                  <th className="py-2.5 px-4">Plano</th>
                  <th className="py-2.5 px-4">Método / Referência</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Valor</th>
                  <th className="py-2.5 px-6 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {overview.payments.map((p) => (
                  <tr key={p.id} className="hover:bg-[#F8F9FB]">
                    <td className="py-3 px-6 font-mono text-xs text-slate-500 whitespace-nowrap">
                      {formatDateTime(p.createdAt)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-[#0F172A]">{p.companyName}</div>
                      <div className="text-xs text-slate-500">Titular: {p.payerName}</div>
                    </td>
                    <td className="py-3 px-4 text-xs font-medium text-[#0F172A]">
                      {SUBSCRIPTION_PLANS[p.planCode]?.name ?? p.planCode}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-mono text-xs text-[#0F172A]">{p.referenceCode}</div>
                      <div className="text-[11px] text-slate-500">
                        {p.paymentMethod === 'multicaixa' ? 'Multicaixa' : 'Transferência'}
                        {p.notes ? ` · ${p.notes}` : ''}
                      </div>
                      {p.hasReceipt && (
                        <button
                          type="button"
                          onClick={() => setPreviewPayment(p)}
                          className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-[#0F766E] hover:underline cursor-pointer"
                        >
                          <FileText className="w-3 h-3" />
                          <span>Ver comprovativo</span>
                        </button>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs font-medium whitespace-nowrap">
                      {p.status === 'confirmado' ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700">
                          <Check className="w-3.5 h-3.5" /> Confirmado
                        </span>
                      ) : p.status === 'pendente' ? (
                        <span className="inline-flex items-center gap-1 text-amber-700">
                          <Clock className="w-3.5 h-3.5" /> Pendente
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-red-700">
                          <XCircle className="w-3.5 h-3.5" /> Rejeitado
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs font-semibold tabular-nums text-[#0F172A]">
                      {formatMoney(p.amount, 'AOA')}
                    </td>
                    <td className="py-3 px-6 text-right whitespace-nowrap">
                      {p.status === 'pendente' ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void handleConfirm(p.id)}
                            disabled={busyId === p.id}
                            className="px-3 py-1.5 text-xs font-medium text-white bg-[#0F766E] hover:bg-[#0D655E] disabled:opacity-50 rounded-md cursor-pointer"
                          >
                            Confirmar
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRejectionReason('');
                              setRejectTarget(p);
                            }}
                            disabled={busyId === p.id}
                            className="px-3 py-1.5 text-xs font-medium text-red-700 border border-red-200 hover:bg-red-50 rounded-md cursor-pointer"
                          >
                            Rejeitar
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-400">
                          {p.reviewedAt ? formatDateShort(p.reviewedAt) : '—'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Companies overview */}
      <div className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E4E7EC]">
          <h2 className="font-display text-base font-semibold text-[#0F172A]">
            Empresas registadas
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[#F8F9FB] text-left text-xs font-medium text-slate-500 border-b border-[#E4E7EC]">
                <th className="py-2.5 px-6">Empresa</th>
                <th className="py-2.5 px-4">Utilizadores</th>
                <th className="py-2.5 px-4">Plano</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4">Validade</th>
                <th className="py-2.5 px-6 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {overview.companies.map((c) => {
                const sub = c.subscription;
                const statusLabel = sub?.isCurrentlyActive
                  ? 'Ativa'
                  : sub?.status === 'suspensa'
                  ? 'Suspensa'
                  : sub?.status === 'expirada'
                  ? 'Expirada'
                  : 'Pendente';
                return (
                  <tr key={c.id} className="hover:bg-[#F8F9FB]">
                    <td className="py-3 px-6">
                      <div className="font-medium text-[#0F172A]">{c.name}</div>
                      <div className="text-xs text-slate-500">
                        {c.nif ? `NIF ${c.nif} · ` : ''}
                        {c.email || '—'}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-700">
                      {c.membersCount}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700">
                      {sub ? SUBSCRIPTION_PLANS[sub.planCode]?.name : '—'}
                    </td>
                    <td className="py-3 px-4 text-xs font-medium">
                      <span
                        className={
                          statusLabel === 'Ativa'
                            ? 'text-emerald-700'
                            : statusLabel === 'Suspensa'
                            ? 'text-red-700'
                            : 'text-amber-700'
                        }
                      >
                        {statusLabel}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600">
                      {sub?.expiresAt ? formatDateShort(sub.expiresAt) : '—'}
                    </td>
                    <td className="py-3 px-6 text-right">
                      {sub && (sub.status === 'ativa' || sub.status === 'suspensa') ? (
                        <button
                          type="button"
                          onClick={() =>
                            void onToggleCompanyStatus(
                              c.id,
                              sub.status === 'ativa' ? 'suspender' : 'reativar',
                            )
                          }
                          className="text-xs font-medium text-[#0F172A] hover:underline cursor-pointer"
                        >
                          {sub.status === 'ativa' ? 'Suspender' : 'Reativar'}
                        </button>
                      ) : (
                        <span className="text-[11px] text-slate-400">Aguardando pag.</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Reject modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4">
          <form
            onSubmit={handleReject}
            className="w-full max-w-md bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-4"
          >
            <h3 className="font-display text-lg font-semibold text-[#0F172A]">
              Rejeitar pagamento
            </h3>
            <p className="text-xs text-slate-600">
              Referência <span className="font-mono font-medium">{rejectTarget.referenceCode}</span>{' '}
              — {rejectTarget.companyName}
            </p>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Motivo da rejeição
              </label>
              <textarea
                required
                rows={3}
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="Ex.: Valor divergente ou transferência não localizada no extrato."
                className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-lg"
              />
            </div>
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 border border-[#D0D5DD] rounded-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={busyId === rejectTarget.id}
                className="px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-lg cursor-pointer"
              >
                Confirmar rejeição
              </button>
            </div>
          </form>
        </div>
      )}

      {previewPayment && (
        <ReceiptPreviewModal
          paymentId={previewPayment.id}
          receiptName={previewPayment.receiptName}
          receiptMime={previewPayment.receiptMime}
          onClose={() => setPreviewPayment(null)}
        />
      )}
    </div>
  );
}
