import { useState } from 'react';
import { ArrowRight, BarChart3, Box, CheckCircle2, ReceiptText } from 'lucide-react';
import { signInWithGoogle } from '../lib/firebase';

export function LoginView() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async () => {
    setError(null);
    setLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('popup-closed-by-user')) {
        setError('Login cancelado. Clique novamente para entrar com sua conta Google.');
      } else {
        setError('Não foi possível autenticar agora. Tente novamente.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FB] flex items-center justify-center px-6 py-12">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 border border-[#E4E7EC] bg-white rounded-xl overflow-hidden">
        {/* Brand & Value column */}
        <div className="lg:col-span-7 p-10 lg:p-14 flex flex-col justify-between bg-[#0F172A] text-white">
          <div>
            <div className="font-display text-2xl font-bold tracking-tight text-white">
              CaixaFlux
            </div>
            <h1 className="mt-10 font-display text-3xl lg:text-4xl font-semibold leading-tight text-balance text-white">
              Vendas, estoque e financeiro em uma única operação.
            </h1>
            <p className="mt-4 text-base text-slate-300 leading-relaxed max-w-lg">
              Registre vendas com baixa automática no estoque, acompanhe margens reais e consulte
              relatórios financeiros completos prontos para exportação.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 sm:grid-cols-3 gap-6 pt-8 border-t border-slate-800">
            <div>
              <ReceiptText className="w-5 h-5 text-emerald-400" strokeWidth={1.75} />
              <div className="mt-3 font-medium text-sm text-white">Ponto de Venda</div>
              <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                Checkout ágil com descontos, clientes e recibo imprimível.
              </p>
            </div>
            <div>
              <Box className="w-5 h-5 text-emerald-400" strokeWidth={1.75} />
              <div className="mt-3 font-medium text-sm text-white">Estoque Real</div>
              <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                Alertas de nível mínimo e histórico auditado de movimentações.
              </p>
            </div>
            <div>
              <BarChart3 className="w-5 h-5 text-emerald-400" strokeWidth={1.75} />
              <div className="mt-3 font-medium text-sm text-white">DRE e Relatórios</div>
              <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                Receita, CMV, despesas e lucro líquido com gráficos por período.
              </p>
            </div>
          </div>
        </div>

        {/* Auth column */}
        <div className="lg:col-span-5 p-10 lg:p-12 flex flex-col justify-center bg-white">
          <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
            Acessar painel
          </h2>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            Entre com sua conta Google para carregar ou criar o ambiente da sua empresa.
          </p>

          <button
            type="button"
            onClick={handleLogin}
            disabled={loading}
            className="mt-8 w-full flex items-center justify-center gap-3 px-5 py-3 text-sm font-medium text-white bg-[#0F172A] hover:bg-[#1E293B] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
          >
            {loading ? (
              <span>Conectando...</span>
            ) : (
              <>
                <span>Entrar com Google</span>
                <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
              </>
            )}
          </button>

          {error && (
            <p className="mt-4 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <div className="mt-10 pt-6 border-t border-[#E4E7EC] space-y-3 text-xs text-slate-600">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" strokeWidth={1.75} />
              <span>Dados isolados por conta em banco PostgreSQL na nuvem.</span>
            </div>
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" strokeWidth={1.75} />
              <span>Exportação direta de vendas, estoque e financeiro em CSV.</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
