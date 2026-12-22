import { useEffect, useState } from 'react';
import { Download, FileText, X } from 'lucide-react';
import { authFetch } from '../lib/firebase';

interface ReceiptPreviewModalProps {
  paymentId: number;
  receiptName?: string | null;
  receiptMime?: string | null;
  onClose: () => void;
}

export function ReceiptPreviewModal({
  paymentId,
  receiptName,
  receiptMime,
  onClose,
}: ReceiptPreviewModalProps) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [resolvedMime, setResolvedMime] = useState<string>(receiptMime || '');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await authFetch(`/api/subscription/payments/${paymentId}/receipt`);
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body?.error || 'Não foi possível carregar o comprovativo.');
        }
        const blob = await res.blob();
        if (!active) return;
        createdUrl = URL.createObjectURL(blob);
        setBlobUrl(createdUrl);
        setResolvedMime(blob.type || receiptMime || '');
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Erro ao abrir comprovativo.');
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();

    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [paymentId, receiptMime]);

  const handleDownload = () => {
    if (!blobUrl) return;
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = receiptName || `comprovativo-${paymentId}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const isPdf = resolvedMime === 'application/pdf';

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4">
      <div className="w-full max-w-3xl bg-white border border-[#E4E7EC] rounded-xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-5 py-3.5 border-b border-[#E4E7EC] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <FileText className="w-4 h-4 text-slate-500 shrink-0" />
            <h3 className="font-display text-sm font-semibold text-[#0F172A] truncate">
              {receiptName || `Comprovativo #${paymentId}`}
            </h3>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {blobUrl && (
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F172A] border border-[#D0D5DD] hover:bg-slate-50 rounded-md cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Descarregar</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar"
              className="p-1.5 text-slate-500 hover:text-[#0F172A] hover:bg-slate-100 rounded-md cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto bg-[#F8F9FB] p-4 flex items-center justify-center min-h-[320px]">
          {loading ? (
            <p className="text-sm text-slate-500">Carregando comprovativo...</p>
          ) : error ? (
            <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3">
              {error}
            </p>
          ) : blobUrl && isPdf ? (
            <iframe
              src={blobUrl}
              title={receiptName || 'Comprovativo PDF'}
              className="w-full h-[70vh] rounded border border-[#E4E7EC] bg-white"
            />
          ) : blobUrl ? (
            <img
              src={blobUrl}
              alt={receiptName || 'Comprovativo de pagamento'}
              className="max-w-full max-h-[70vh] object-contain rounded border border-[#E4E7EC] bg-white"
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}
