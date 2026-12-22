import { useState } from 'react';
import { Trash2, UserPlus, X } from 'lucide-react';
import type {
  CompanyInvite,
  CompanyMember,
  UserProfile,
} from '../shared/types';
import {
  ROLE_LABELS,
  SUBSCRIPTION_PLANS,
  formatDateShort,
} from '../shared/types';

interface TeamViewProps {
  profile: UserProfile;
  members: CompanyMember[];
  invites: CompanyInvite[];
  loading: boolean;
  onInviteMember: (payload: { email: string; role: 'manager' | 'seller' }) => Promise<void>;
  onRevokeInvite: (inviteId: number) => Promise<void>;
  onRemoveMember: (userId: number) => Promise<void>;
}

export function TeamView({
  profile,
  members,
  invites,
  loading,
  onInviteMember,
  onRevokeInvite,
  onRemoveMember,
}: TeamViewProps) {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'manager' | 'seller'>('seller');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const plan = profile.subscription
    ? SUBSCRIPTION_PLANS[profile.subscription.planCode]
    : SUBSCRIPTION_PLANS.basico;
  const usedSeats = members.length + invites.length;
  const canManage = profile.role === 'owner' || profile.role === 'manager';

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSubmitting(true);
    try {
      await onInviteMember({ email: email.trim(), role });
      setEmail('');
      setSuccess(
        'Convite criado. Quando o utilizador iniciar sessão com Google usando esse e-mail, poderá entrar diretamente na empresa.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao convidar utilizador.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Seats summary */}
      <div className="bg-white border border-[#E4E7EC] rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-semibold text-[#0F172A]">
            Equipa de {profile.company?.name}
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Vários utilizadores podem operar a mesma empresa com dados totalmente isolados de
            outras empresas.
          </p>
        </div>
        <div className="text-right">
          <div className="text-xs text-slate-500">Utilizadores (Plano {plan.name})</div>
          <div className="font-mono text-xl font-semibold text-[#0F172A] tabular-nums">
            {usedSeats} / {plan.maxUsers}
          </div>
        </div>
      </div>

      {/* Invite form */}
      {canManage && (
        <form
          onSubmit={handleInvite}
          className="bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-[#0F172A]" />
            <h3 className="font-display text-sm font-semibold text-[#0F172A]">
              Convidar novo utilizador
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="email.do.colaborador@empresa.com"
              className="sm:col-span-6 px-3 py-2 text-sm border border-[#D0D5DD] rounded-lg focus:outline-none focus:border-[#0F172A]"
            />
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as 'manager' | 'seller')}
              className="sm:col-span-3 px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-lg"
            >
              <option value="seller">Vendedor</option>
              <option value="manager">Gestor</option>
            </select>
            <button
              type="submit"
              disabled={submitting}
              className="sm:col-span-3 px-4 py-2 text-xs font-medium text-white bg-[#0F172A] hover:bg-[#1E293B] disabled:opacity-60 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
            >
              {submitting ? 'A convidar...' : 'Enviar convite'}
            </button>
          </div>

          {error && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}
          {success && (
            <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
              {success}
            </p>
          )}
        </form>
      )}

      {/* Active members */}
      <div className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E4E7EC]">
          <h3 className="font-display text-sm font-semibold text-[#0F172A]">
            Utilizadores ativos ({members.length})
          </h3>
        </div>
        {loading && members.length === 0 ? (
          <div className="p-6 space-y-3">
            {[1, 2].map((i) => (
              <div key={i} className="h-10 bg-slate-100 rounded animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#F8F9FB] text-left text-xs font-medium text-slate-500 border-b border-[#E4E7EC]">
                  <th className="py-2.5 px-6">Nome</th>
                  <th className="py-2.5 px-4">E-mail</th>
                  <th className="py-2.5 px-4">Função</th>
                  <th className="py-2.5 px-4">Entrada</th>
                  <th className="py-2.5 px-6 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {members.map((m) => (
                  <tr key={m.id} className="hover:bg-[#F8F9FB]">
                    <td className="py-2.5 px-6 font-medium text-[#0F172A]">
                      {m.displayName || 'Utilizador'}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-600">{m.email}</td>
                    <td className="py-2.5 px-4 text-xs font-medium text-slate-700">
                      {ROLE_LABELS[m.role]}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-xs text-slate-500">
                      {formatDateShort(m.createdAt)}
                    </td>
                    <td className="py-2.5 px-6 text-right">
                      {profile.role === 'owner' && m.role !== 'owner' ? (
                        <button
                          type="button"
                          onClick={() => void onRemoveMember(m.id)}
                          aria-label="Remover utilizador"
                          className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      ) : (
                        <span className="text-[11px] text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pending invites */}
      {invites.length > 0 && (
        <div className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E4E7EC]">
            <h3 className="font-display text-sm font-semibold text-[#0F172A]">
              Convites pendentes ({invites.length})
            </h3>
          </div>
          <ul className="divide-y divide-[#F1F5F9]">
            {invites.map((inv) => (
              <li
                key={inv.id}
                className="px-6 py-3 flex items-center justify-between gap-4 text-sm"
              >
                <div>
                  <div className="font-medium text-[#0F172A]">{inv.email}</div>
                  <div className="text-xs text-slate-500">
                    {ROLE_LABELS[inv.role]} · Enviado em {formatDateShort(inv.createdAt)}
                  </div>
                </div>
                {canManage && (
                  <button
                    type="button"
                    onClick={() => void onRevokeInvite(inv.id)}
                    className="inline-flex items-center gap-1 text-xs text-red-700 hover:underline cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Revogar</span>
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
