import { useState } from 'react';
import { Check, LogOut, ShieldCheck } from 'lucide-react';
import type { CurrencyCode, PlanCode, UserProfile } from '../shared/types';
import {
  CURRENCY_OPTIONS,
  ROLE_LABELS,
  SUBSCRIPTION_PLANS,
  formatMoney,
} from '../shared/types';

interface OnboardingViewProps {
  profile: UserProfile;
  onCreateCompany: (payload: {
    name: string;
    nif?: string;
    phone?: string;
    email?: string;
    currency: CurrencyCode;
    planCode: PlanCode;
  }) => Promise<void>;
  onAcceptInvite: (inviteId: number) => Promise<void>;
  onOpenAdmin: () => void;
  onLogout: () => void;
}

export function OnboardingView({
  profile,
  onCreateCompany,
  onAcceptInvite,
  onOpenAdmin,
  onLogout,
}: OnboardingViewProps) {
  const [name, setName] = useState('');
  const [nif, setNif] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState(profile.email);
  const [currency, setCurrency] = useState<CurrencyCode>('AOA');
  const [planCode, setPlanCode] = useState<PlanCode>('basico');
  const [submitting, setSubmitting] = useState(false);
  const [acceptingId, setAcceptingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 2) {
      setError('Informe o nome da empresa.');
      return;
    }
    setSubmitting(true);
    try {
      await onCreateCompany({
        name: name.trim(),
        nif: nif.trim() || undefined,
        phone: phone.trim() || undefined,
        email: email.trim() || undefined,
        currency,
        planCode,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao registar empresa.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAccept = async (inviteId: number) => {
    setError(null);
    setAcceptingId(inviteId);
    try {
      await onAcceptInvite(inviteId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao aceitar convite.');
    } finally {
      setAcceptingId(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FB]">
      <header className="h-16 bg-white border-b border-[#E4E7EC] px-6 flex items-center justify-between gap-4">
        <span className="font-display text-xl font-bold tracking-tight text-[#0F172A]">
          CaixaFlux
        </span>
        <div className="flex items-center gap-3">
          {profile.isPlatformAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F172A] border border-[#D0D5DD] hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Administração</span>
            </button>
          )}
          <span className="hidden sm:inline text-xs text-slate-500">{profile.email}</span>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-[#E4E7EC] hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sair</span>
          </button>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-10 space-y-8">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#0F172A]">
            Configure a sua empresa
          </h1>
          <p className="mt-2 text-sm text-slate-600 max-w-2xl">
            Passo 1 de 2: registe os dados da empresa e escolha o plano mensal. O acesso às
            funcionalidades será liberado assim que o pagamento por Multicaixa ou transferência
            for confirmado.
          </p>
        </div>

        {/* Pending invites for this user */}
        {profile.pendingInvitesForUser.length > 0 && (
          <div className="bg-white border border-emerald-200 rounded-xl p-6 space-y-4">
            <div>
              <h2 className="font-display text-base font-semibold text-[#0F172A]">
                Convites pendentes para o seu e-mail
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Aceite um convite para entrar imediatamente numa empresa existente.
              </p>
            </div>
            <ul className="divide-y divide-[#F1F5F9]">
              {profile.pendingInvitesForUser.map((inv) => (
                <li
                  key={inv.id}
                  className="py-3 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-sm font-semibold text-[#0F172A]">{inv.companyName}</div>
                    <div className="text-xs text-slate-500">
                      Função atribuída: {ROLE_LABELS[inv.role]}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleAccept(inv.id)}
                    disabled={acceptingId === inv.id}
                    className="px-4 py-2 text-xs font-medium text-white bg-[#0F766E] hover:bg-[#0D655E] disabled:opacity-60 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {acceptingId === inv.id ? 'Entrando...' : 'Aceitar convite'}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Company details */}
          <div className="bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-4">
            <h2 className="font-display text-base font-semibold text-[#0F172A] pb-3 border-b border-[#E4E7EC]">
              Dados da empresa
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nome da empresa / loja
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex.: Comércio Horizonte, Lda"
                  className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-lg focus:outline-none focus:border-[#0F172A]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  NIF / Documento fiscal (opcional)
                </label>
                <input
                  type="text"
                  value={nif}
                  onChange={(e) => setNif(e.target.value)}
                  placeholder="Ex.: 5401234567"
                  className="w-full px-3 py-2 text-sm font-mono border border-[#D0D5DD] rounded-lg focus:outline-none focus:border-[#0F172A]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Telefone / WhatsApp (opcional)
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+244 923 000 000"
                  className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-lg focus:outline-none focus:border-[#0F172A]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  E-mail comercial
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-lg focus:outline-none focus:border-[#0F172A]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Moeda principal de operação
                </label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                  className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#D0D5DD] rounded-lg focus:outline-none focus:border-[#0F172A]"
                >
                  {CURRENCY_OPTIONS.map((opt) => (
                    <option key={opt.code} value={opt.code}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Plan selection */}
          <div className="space-y-3">
            <h2 className="font-display text-base font-semibold text-[#0F172A]">
              Escolha o plano mensal
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(['basico', 'profissional'] as PlanCode[]).map((code) => {
                const plan = SUBSCRIPTION_PLANS[code];
                const selected = planCode === code;
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setPlanCode(code)}
                    className={`text-left p-6 bg-white border rounded-xl transition-colors cursor-pointer flex flex-col justify-between ${
                      selected
                        ? 'border-[#0F172A] ring-1 ring-[#0F172A]'
                        : 'border-[#E4E7EC] hover:border-slate-400'
                    }`}
                  >
                    <div>
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="font-display text-lg font-semibold text-[#0F172A]">
                          {plan.name}
                        </span>
                        <span className="font-mono text-lg font-semibold text-[#0F172A] tabular-nums">
                          {formatMoney(plan.monthlyPriceAOA, 'AOA')}
                          <span className="text-xs font-sans font-normal text-slate-500">
                            /mês
                          </span>
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs text-slate-600">{plan.tagline}</p>

                      <ul className="mt-5 space-y-2 text-xs text-slate-700">
                        {plan.features.map((feat) => (
                          <li key={feat} className="flex items-start gap-2">
                            <Check
                              className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5"
                              strokeWidth={2}
                            />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="mt-5 pt-3 border-t border-[#F1F5F9] text-xs font-medium text-[#0F172A]">
                      {selected ? 'Plano selecionado' : 'Clique para selecionar'}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {error && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-3 text-sm font-semibold text-white bg-[#0F172A] hover:bg-[#1E293B] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
            >
              {submitting ? 'Registando empresa...' : 'Criar empresa e prosseguir para pagamento'}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
