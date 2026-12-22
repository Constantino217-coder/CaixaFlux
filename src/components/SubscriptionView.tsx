import { useState } from 'react';
import {
  Check,
  Clock,
  Download,
  FileText,
  LogOut,
  Paperclip,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import { ReceiptPreviewModal } from './ReceiptPreviewModal';
import type {
  PlanCode,
  SubscriptionPayment,
  SubscriptionPaymentMethod,
  UserProfile,
} from '../shared/types';
import {
  MANUAL_PAYMENT_INSTRUCTIONS,
  SUBSCRIPTION_PLANS,
  formatDateShort,
  formatDateTime,
  formatMoney,
} from '../shared/types';

interface SubscriptionViewProps {
  profile: UserProfile;
  payments: SubscriptionPayment[];
  isGateScreen?: boolean;
  onSubmitPayment: (payload: {
    planCode: PlanCode;
    paymentMethod: SubscriptionPaymentMethod;
    referenceCode: string;
    payerName: string;
    notes?: string;
    receiptName?: string;
    receiptMime?: string;
    receiptData?: string;
  }) => Promise<void>;
  onDownloadBackup?: () => Promise<void>;
  onOpenAdmin?: () => void;
  onLogout?: () => void;
}

export function SubscriptionView({
  profile,
  payments,
  isGateScreen = false,
  onSubmitPayment,
  onDownloadBackup,
  onOpenAdmin,
  onLogout,
}: SubscriptionViewProps) {
  const initialPlan: PlanCode = profile.subscription?.planCode ?? 'basico';
  const [selectedPlan, setSelectedPlan] = useState<PlanCode>(initialPlan);
  const [paymentMethod, setPaymentMethod] = useState<SubscriptionPaymentMethod>('multicaixa');
  const [referenceCode, setReferenceCode] = useState('');
  const [payerName, setPayerName] = useState(profile.displayName || profile.company?.name || '');
  const [notes, setNotes] = useState('');
  const [receiptFile, setReceiptFile] = useState<{
    name: string;
    mime: string;
    dataUrl: string;
  } | null>(null);
  const [previewPayment, setPreviewPayment] = useState<SubscriptionPayment | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [backingUp, setBackingUp] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const sub = profile.subscription;
  const isActive = Boolean(sub?.isCurrentlyActive);
  const hasPendingPayment = Boolean(profile.pendingPayment);
  const activePlan = sub ? SUBSCRIPTION_PLANS[sub.planCode] : null;
  const targetPlan = SUBSCRIPTION_PLANS[selectedPlan];

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) {
      setReceiptFile(null);
      return;
    }
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (!allowed.includes(file.type)) {
      setError('Formato não suportado. Envie imagem (PNG, JPG, WebP) ou PDF.');
      e.target.value = '';
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError('O comprovativo deve ter no máximo 2 MB.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setReceiptFile({ name: file.name, mime: file.type, dataUrl: reader.result });
      }
    };
    reader.onerror = () => setError('Não foi possível ler o ficheiro selecionado.');
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    if (referenceCode.trim().length < 3) {
      setError('Informe o número de referência ou comprovativo da operação.');
      return;
    }
    setSubmitting(true);
    try {
      await onSubmitPayment({
        planCode: selectedPlan,
        paymentMethod,
        referenceCode: referenceCode.trim(),
        payerName: payerName.trim(),
        notes: notes.trim() || undefined,
        receiptName: receiptFile?.name,
        receiptMime: receiptFile?.mime,
        receiptData: receiptFile?.dataUrl,
      });
      setReferenceCode('');
      setNotes('');
      setReceiptFile(null);
      setSuccessMsg(
        'Comprovativo enviado com sucesso. A assinatura será ativada assim que a administração confirmar o pagamento.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao enviar comprovativo.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleBackup = async () => {
    if (!onDownloadBackup) return;
    setBackingUp(true);
    setError(null);
    try {
      await onDownloadBackup();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao gerar backup.');
    } finally {
      setBackingUp(false);
    }
  };

  const content = (
    <div className="space-y-6 max-w-5xl">
      {/* Status Banner */}
      <div className="bg-white border border-[#E4E7EC] rounded-xl p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-xs font-medium text-slate-500">
              {profile.company?.name} · Estado da assinatura
            </div>
            <h2 className="mt-1 font-display text-xl font-semibold text-[#0F172A]">
              {isActive && activePlan
                ? `Plano ${activePlan.name} ativo`
                : hasPendingPayment
                ? 'Pagamento aguardando confirmação'
                : sub?.status === 'suspensa'
                ? 'Assinatura suspensa'
                : sub?.status === 'expirada'
                ? 'Assinatura expirada'
                : 'Ative a sua assinatura para começar'}
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 max-w-2xl">
              {isActive && sub?.expiresAt
                ? `Válida até ${formatDateShort(sub.expiresAt)} (${sub.daysRemaining} dia(s) restante(s)).`
                : hasPendingPayment
                ? `Recebemos o comprovativo ${profile.pendingPayment?.referenceCode} (${formatMoney(profile.pendingPayment?.amount ?? 0, 'AOA')}). O acesso é liberado automaticamente assim que o pagamento for confirmado pela administração.`
                : 'A utilização do sistema requer uma assinatura mensal ativa. Escolha o plano, efetue o pagamento por Multicaixa ou transferência bancária e informe a referência do comprovativo.'}
            </p>
          </div>

          {isActive && (
            <div className="text-right">
              <div className="text-xs text-slate-500">Valor mensal</div>
              <div className="font-mono text-lg font-semibold text-[#0F172A] tabular-nums">
                {formatMoney(activePlan?.monthlyPriceAOA ?? 0, 'AOA')}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Backup module (Pro plan & active) */}
      {isActive && onDownloadBackup && (
        <div className="bg-white border border-[#E4E7EC] rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-base font-semibold text-[#0F172A]">
              Backup completo dos dados
            </h3>
            <p className="text-xs text-slate-600 mt-1 max-w-xl">
              Exporte uma cópia integral em JSON contendo empresa, utilizadores, produtos,
              movimentações de estoque, clientes, vendas, financeiro e histórico de pagamentos.
            </p>
          </div>
          {sub?.planCode === 'profissional' ? (
            <button
              type="button"
              onClick={handleBackup}
              disabled={backingUp}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-[#0F172A] hover:bg-[#1E293B] disabled:opacity-60 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" />
              <span>{backingUp ? 'Gerando backup...' : 'Descarregar backup (JSON)'}</span>
            </button>
          ) : (
            <span className="text-xs font-medium text-amber-700">
              Disponível no plano Profissional
            </span>
          )}
        </div>
      )}

      {/* Payment instructions + submit form */}
      {!hasPendingPayment && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-6 space-y-4">
            <h3 className="font-display text-base font-semibold text-[#0F172A]">
              1. Selecione o plano mensal
            </h3>
            <div className="space-y-3">
              {(['basico', 'profissional'] as PlanCode[]).map((code) => {
                const plan = SUBSCRIPTION_PLANS[code];
                const selected = selectedPlan === code;
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setSelectedPlan(code)}
                    className={`w-full text-left p-5 bg-white border rounded-xl transition-colors cursor-pointer ${
                      selected
                        ? 'border-[#0F172A] ring-1 ring-[#0F172A]'
                        : 'border-[#E4E7EC] hover:border-slate-400'
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-display text-base font-semibold text-[#0F172A]">
                        {plan.name}
                      </span>
                      <span className="font-mono text-base font-semibold text-[#0F172A] tabular-nums">
                        {formatMoney(plan.monthlyPriceAOA, 'AOA')}
                        <span className="text-xs font-sans font-normal text-slate-500">/mês</span>
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">{plan.tagline}</p>
                    <ul className="mt-3 space-y-1.5 text-xs text-slate-700">
                      {plan.features.map((f) => (
                        <li key={f} className="flex items-start gap-2">
                          <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-6 bg-white border border-[#E4E7EC] rounded-xl p-6 flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <div>
                <h3 className="font-display text-base font-semibold text-[#0F172A]">
                  2. Efetue o pagamento e envie o comprovativo
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Valor a transferir para o plano <strong>{targetPlan.name}</strong>:{' '}
                  <span className="font-mono font-semibold text-[#0F172A]">
                    {formatMoney(targetPlan.monthlyPriceAOA, 'AOA')}
                  </span>
                </p>
              </div>

              <div className="p-4 bg-[#F8F9FB] border border-[#E4E7EC] rounded-lg space-y-2 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Banco</span>
                  <span className="font-medium text-[#0F172A]">
                    {MANUAL_PAYMENT_INSTRUCTIONS.bankName}
                  </span>
                </div>
                {MANUAL_PAYMENT_INSTRUCTIONS.accountHolder && (
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Titular</span>
                    <span className="font-medium text-[#0F172A]">
                      {MANUAL_PAYMENT_INSTRUCTIONS.accountHolder}
                    </span>
                  </div>
                )}
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">IBAN</span>
                  <span className="font-mono font-medium text-[#0F172A]">
                    {MANUAL_PAYMENT_INSTRUCTIONS.iban}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Multicaixa Express</span>
                  <span className="font-mono font-medium text-[#0F172A]">
                    {MANUAL_PAYMENT_INSTRUCTIONS.multicaixaExpress}
                  </span>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Método utilizado
                  </label>
                  <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                    {([
                      ['multicaixa', 'Multicaixa'],
                      ['transferencia', 'Transferência Bancária'],
                    ] as const).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setPaymentMethod(key)}
                        className={`flex-1 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                          paymentMethod === key
                            ? 'bg-white text-[#0F172A] shadow-xs'
                            : 'text-slate-600 hover:text-[#0F172A]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nº de operação / Referência do comprovativo
                  </label>
                  <input
                    type="text"
                    required
                    value={referenceCode}
                    onChange={(e) => setReferenceCode(e.target.value)}
                    placeholder="Ex.: MCX-2026-88412 ou nº do talão"
                    className="w-full px-3 py-2 text-sm font-mono border border-[#D0D5DD] rounded-lg focus:outline-none focus:border-[#0F172A]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nome do titular da conta pagadora
                  </label>
                  <input
                    type="text"
                    required
                    value={payerName}
                    onChange={(e) => setPayerName(e.target.value)}
                    placeholder="Nome completo ou razão social"
                    className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-lg focus:outline-none focus:border-[#0F172A]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Observações (opcional)
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Data/hora da transferência ou contacto"
                    className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-lg focus:outline-none focus:border-[#0F172A]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Anexar comprovativo (PNG, JPG, WebP ou PDF até 2 MB)
                  </label>
                  {receiptFile ? (
                    <div className="flex items-center justify-between gap-2 px-3 py-2 bg-[#F8F9FB] border border-[#D0D5DD] rounded-lg text-xs">
                      <span className="flex items-center gap-2 min-w-0 text-[#0F172A]">
                        <FileText className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        <span className="truncate">{receiptFile.name}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setReceiptFile(null)}
                        aria-label="Remover ficheiro"
                        className="text-slate-500 hover:text-red-700 cursor-pointer shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <label className="flex items-center justify-center gap-2 px-3 py-2.5 text-xs font-medium text-slate-700 bg-[#F8F9FB] hover:bg-slate-100 border border-dashed border-[#D0D5DD] rounded-lg cursor-pointer transition-colors">
                      <Paperclip className="w-3.5 h-3.5" />
                      <span>Selecionar ficheiro do comprovativo (opcional)</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,application/pdf"
                        onChange={handleFileChange}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>

                {error && (
                  <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                    {error}
                  </p>
                )}

                {successMsg && (
                  <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                    {successMsg}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#0D655E] disabled:opacity-60 rounded-lg cursor-pointer"
                >
                  {submitting
                    ? 'Enviando comprovativo...'
                    : `Enviar comprovativo · ${formatMoney(targetPlan.monthlyPriceAOA, 'AOA')}`}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Payment history (preserved forever) */}
      <div className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E4E7EC]">
          <h3 className="font-display text-base font-semibold text-[#0F172A]">
            Histórico de pagamentos da assinatura
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Todos os comprovativos enviados ficam preservados permanentemente para auditoria.
          </p>
        </div>

        {payments.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Nenhum pagamento registado ainda.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#F8F9FB] text-left text-xs font-medium text-slate-500 border-b border-[#E4E7EC]">
                  <th className="py-2.5 px-6">Data</th>
                  <th className="py-2.5 px-4">Plano</th>
                  <th className="py-2.5 px-4">Método</th>
                  <th className="py-2.5 px-4">Referência</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-6 text-right">Valor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {payments.map((p) => (
                  <tr key={p.id} className="hover:bg-[#F8F9FB]">
                    <td className="py-2.5 px-6 font-mono text-xs text-slate-500 whitespace-nowrap">
                      {formatDateTime(p.createdAt)}
                    </td>
                    <td className="py-2.5 px-4 text-xs font-medium text-[#0F172A]">
                      {SUBSCRIPTION_PLANS[p.planCode]?.name ?? p.planCode}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-600">
                      {p.paymentMethod === 'multicaixa' ? 'Multicaixa' : 'Transferência'}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-xs text-slate-700">
                      <div>{p.referenceCode}</div>
                      {p.hasReceipt && (
                        <button
                          type="button"
                          onClick={() => setPreviewPayment(p)}
                          className="mt-1 inline-flex items-center gap-1 font-sans text-[11px] font-medium text-[#0F766E] hover:underline cursor-pointer"
                        >
                          <FileText className="w-3 h-3" />
                          <span>Ver comprovativo</span>
                        </button>
                      )}
                      {p.rejectionReason && (
                        <div className="font-sans text-[11px] text-red-700 mt-0.5">
                          Motivo: {p.rejectionReason}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-xs font-medium whitespace-nowrap">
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
                    <td className="py-2.5 px-6 text-right font-mono text-xs font-semibold tabular-nums text-[#0F172A]">
                      {formatMoney(p.amount, 'AOA')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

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

  if (!isGateScreen) {
    return content;
  }

  return (
    <div className="min-h-screen bg-[#F8F9FB]">
      <header className="h-16 bg-white border-b border-[#E4E7EC] px-6 flex items-center justify-between gap-4">
        <span className="font-display text-xl font-bold tracking-tight text-[#0F172A]">
          CaixaFlux
        </span>
        <div className="flex items-center gap-3">
          {profile.isPlatformAdmin && onOpenAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#0F172A] hover:bg-[#1E293B] rounded-lg cursor-pointer whitespace-nowrap shrink-0"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Painel Admin</span>
            </button>
          )}
          <span className="hidden sm:inline text-xs text-slate-500">{profile.email}</span>
          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-[#E4E7EC] hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sair</span>
            </button>
          )}
        </div>
      </header>
      <main className="max-w-5xl mx-auto px-6 py-10">{content}</main>
    </div>
  );
}
