import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  acceptCompanyInvite,
  adjustProductStock,
  adminReviewSubscriptionPayment,
  adminToggleCompanySuspension,
  cancelSale,
  createCashClosure,
  createCompanyForUser,
  createCustomer,
  createExchangeRate,
  createFinancialEntry,
  createProduct,
  createSale,
  deleteCustomer,
  deleteFinancialEntry,
  deleteProduct,
  generateCompanyBackup,
  getAdminOverview,
  getDashboardSummary,
  getExchangeRates,
  getInventoryForecast,
  getOrCreateUser,
  getReportData,
  getSubscriptionPaymentReceipt,
  inviteCompanyMember,
  listCashClosures,
  listCompanyPayments,
  listCompanyTeam,
  listCustomers,
  listFinancialEntries,
  listProducts,
  listSales,
  listStockMovements,
  removeCompanyMember,
  revokeCompanyInvite,
  submitSubscriptionPayment,
  toggleFinancialEntryStatus,
  updateCompanySettings,
  updateProduct,
} from './src/db/queries.ts';
import type { PlanCode, UserProfile } from './src/shared/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env['PORT'] ?? 3000);

app.use(express.json({ limit: '5mb' }));

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok' });
});

interface ContextRequest extends AuthRequest {
  profile?: UserProfile;
}

async function resolveProfile(req: AuthRequest): Promise<UserProfile> {
  const uid = req.user!.uid;
  const email = req.user!.email ?? '';
  const name = typeof req.user!.name === 'string' ? req.user!.name : null;
  const emailVerified = Boolean(req.user!.email_verified);
  return await getOrCreateUser(uid, email, name, emailVerified);
}

// Middleware: requires authenticated user with a company AND an active confirmed subscription
const requireActiveSubscription = async (
  req: ContextRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const profile = await resolveProfile(req);
    req.profile = profile;

    if (!profile.companyId || !profile.company) {
      res.status(403).json({
        error: 'É necessário criar ou aceitar um convite de empresa antes de aceder ao sistema.',
        code: 'COMPANY_REQUIRED',
      });
      return;
    }

    if (!profile.subscription || !profile.subscription.isCurrentlyActive) {
      res.status(403).json({
        error:
          'A assinatura da sua empresa não está ativa. Efetue o pagamento e aguarde a confirmação administrativa.',
        code: 'SUBSCRIPTION_REQUIRED',
      });
      return;
    }

    next();
  } catch (err) {
    console.error('requireActiveSubscription error:', err);
    res.status(500).json({ error: 'Erro ao validar acesso da empresa.' });
  }
};

// Middleware: requires Profissional plan (for Financial, Reports, Full Backup)
const requireProPlan = (req: ContextRequest, res: Response, next: NextFunction): void => {
  const plan = req.profile?.subscription?.planCode;
  if (plan !== 'profissional') {
    res.status(403).json({
      error:
        'Esta funcionalidade está disponível no plano Profissional. Atualize a sua assinatura para desbloquear.',
      code: 'PLAN_UPGRADE_REQUIRED',
    });
    return;
  }
  next();
};

// Middleware: requires Platform Admin (for confirming manual payments)
const requirePlatformAdmin = async (
  req: ContextRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const profile = await resolveProfile(req);
    req.profile = profile;
    if (!profile.isPlatformAdmin) {
      res.status(403).json({ error: 'Acesso restrito à administração da plataforma.' });
      return;
    }
    next();
  } catch (err) {
    console.error('requirePlatformAdmin error:', err);
    res.status(500).json({ error: 'Erro ao verificar permissões administrativas.' });
  }
};

// ==================== VALIDATION SCHEMAS ====================

const companyCreateSchema = z.object({
  name: z.string().min(2).max(140),
  nif: z.string().max(40).optional(),
  phone: z.string().max(40).optional(),
  email: z.string().email().optional().or(z.literal('')),
  currency: z.enum(['AOA', 'BRL', 'EUR', 'USD']).default('AOA'),
  planCode: z.enum(['basico', 'profissional']).default('basico'),
});

const settingsSchema = z.object({
  businessName: z.string().min(1).max(120).optional(),
  currency: z.enum(['AOA', 'BRL', 'EUR', 'USD']).optional(),
  nif: z.string().max(40).optional(),
  phone: z.string().max(40).optional(),
});

const ALLOWED_RECEIPT_MIMES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
] as const;

const paymentSubmitSchema = z.object({
  planCode: z.enum(['basico', 'profissional']),
  paymentMethod: z.enum(['multicaixa', 'transferencia']),
  referenceCode: z.string().min(3).max(100),
  payerName: z.string().min(2).max(140),
  notes: z.string().max(400).optional(),
  receiptName: z.string().max(180).optional(),
  receiptMime: z.enum(ALLOWED_RECEIPT_MIMES).optional(),
  receiptData: z.string().max(3_200_000).optional(),
});

const cashClosureSchema = z.object({
  shiftLabel: z.string().min(1).max(60),
  openingFloat: z.coerce.number().min(0).max(999999999).default(0),
  countedCash: z.coerce.number().min(0).max(999999999).default(0),
  countedMulticaixa: z.coerce.number().min(0).max(999999999).default(0),
  countedTransfer: z.coerce.number().min(0).max(999999999).default(0),
  countedCard: z.coerce.number().min(0).max(999999999).default(0),
  notes: z.string().max(400).optional(),
});

const exchangeRateSchema = z.object({
  usdToAoa: z.coerce.number().positive().max(1_000_000),
  eurToAoa: z.coerce.number().positive().max(1_000_000),
  rateDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  notes: z.string().max(240).optional(),
});

const inviteSchema = z.object({
  email: z.string().email().max(160),
  role: z.enum(['manager', 'seller']).default('seller'),
});

const adminReviewSchema = z.object({
  action: z.enum(['confirmado', 'rejeitado']),
  rejectionReason: z.string().max(300).optional(),
});

const productCreateSchema = z.object({
  sku: z.string().min(1).max(40),
  name: z.string().min(1).max(160),
  category: z.string().min(1).max(80),
  unit: z.string().min(1).max(16).default('un'),
  costPrice: z.coerce.number().min(0).max(999999999),
  salePrice: z.coerce.number().min(0).max(999999999),
  stockQuantity: z.coerce.number().int().min(0).max(1000000).default(0),
  minStock: z.coerce.number().int().min(0).max(1000000).default(5),
});

const productUpdateSchema = z.object({
  sku: z.string().min(1).max(40).optional(),
  name: z.string().min(1).max(160).optional(),
  category: z.string().min(1).max(80).optional(),
  unit: z.string().min(1).max(16).optional(),
  costPrice: z.coerce.number().min(0).max(999999999).optional(),
  salePrice: z.coerce.number().min(0).max(999999999).optional(),
  minStock: z.coerce.number().int().min(0).max(1000000).optional(),
  active: z.boolean().optional(),
});

const stockAdjustSchema = z.object({
  type: z.enum(['entrada', 'saida', 'ajuste']),
  quantity: z.coerce.number().int().min(0).max(1000000),
  reason: z.string().min(1).max(200),
  unitCost: z.coerce.number().min(0).max(999999999).optional(),
  recordExpense: z.boolean().optional(),
});

const customerSchema = z.object({
  name: z.string().min(1).max(140),
  phone: z.string().max(40).optional(),
  email: z.string().email().optional().or(z.literal('')),
  document: z.string().max(40).optional(),
});

const saleCreateSchema = z.object({
  customerId: z.number().int().positive().nullable().optional(),
  customerName: z.string().max(140).optional(),
  paymentMethod: z.enum([
    'multicaixa',
    'pix',
    'cartao_credito',
    'cartao_debito',
    'dinheiro',
    'transferencia',
  ]),
  discount: z.coerce.number().min(0).max(999999999).default(0),
  notes: z.string().max(400).optional(),
  clientSaleId: z.string().min(4).max(120).optional(),
  items: z
    .array(
      z.object({
        productId: z.number().int().positive(),
        quantity: z.number().int().positive().max(100000),
        unitPrice: z.number().min(0).max(999999999).optional(),
      }),
    )
    .min(1)
    .max(100),
});

const financialEntrySchema = z.object({
  type: z.enum(['receita', 'despesa']),
  category: z.string().min(1).max(80),
  description: z.string().min(1).max(220),
  amount: z.coerce.number().positive().max(999999999),
  paymentMethod: z.string().max(40).nullable().optional(),
  status: z.enum(['pago', 'pendente']).default('pago'),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  paidDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
});

const financialStatusSchema = z.object({
  status: z.enum(['pago', 'pendente']),
});

function parseIdParam(raw: string): number | null {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

// ==================== ME, ONBOARDING & SUBSCRIPTIONS ====================

app.get('/api/me', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const profile = await resolveProfile(req);
    res.json({ user: profile });
  } catch (err) {
    console.error('/api/me error:', err);
    res.status(500).json({ error: 'Erro ao carregar perfil.' });
  }
});

app.post('/api/company/register', requireAuth, async (req: AuthRequest, res: Response) => {
  const parsed = companyCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Verifique os dados da empresa antes de continuar.' });
    return;
  }
  try {
    const profile = await resolveProfile(req);
    if (profile.companyId) {
      res.status(400).json({ error: 'Esta conta já está vinculada a uma empresa.' });
      return;
    }
    await createCompanyForUser(profile.id, parsed.data);
    const updated = await resolveProfile(req);
    res.status(201).json({ user: updated });
  } catch (err) {
    console.error('POST /api/company/register error:', err);
    res.status(500).json({ error: 'Erro ao registar empresa.' });
  }
});

app.post('/api/invites/:id/accept', requireAuth, async (req: AuthRequest, res: Response) => {
  const inviteId = parseIdParam(String(req.params['id']));
  if (!inviteId) {
    res.status(400).json({ error: 'ID de convite inválido.' });
    return;
  }
  try {
    const profile = await resolveProfile(req);
    if (profile.companyId) {
      res.status(400).json({ error: 'Esta conta já pertence a uma empresa.' });
      return;
    }
    const result = await acceptCompanyInvite(profile.id, profile.email, inviteId);
    if ('error' in result) {
      res.status(400).json({ error: result.error });
      return;
    }
    const updated = await resolveProfile(req);
    res.json({ user: updated });
  } catch (err) {
    console.error('POST /api/invites/:id/accept error:', err);
    res.status(500).json({ error: 'Erro ao aceitar convite.' });
  }
});

app.patch('/api/me', requireAuth, async (req: AuthRequest, res: Response) => {
  const parsed = settingsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Dados de configuração inválidos.' });
    return;
  }
  try {
    const profile = await resolveProfile(req);
    if (!profile.companyId) {
      res.status(400).json({ error: 'Empresa não encontrada.' });
      return;
    }
    await updateCompanySettings(profile.companyId, profile.id, parsed.data);
    const updated = await resolveProfile(req);
    res.json({ user: updated });
  } catch (err) {
    console.error('PATCH /api/me error:', err);
    res.status(500).json({ error: 'Erro ao atualizar configurações.' });
  }
});

app.get('/api/subscription/payments', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const profile = await resolveProfile(req);
    if (!profile.companyId) {
      res.json({ payments: [] });
      return;
    }
    const payments = await listCompanyPayments(profile.companyId);
    res.json({ payments });
  } catch (err) {
    console.error('GET /api/subscription/payments error:', err);
    res.status(500).json({ error: 'Erro ao carregar histórico de pagamentos.' });
  }
});

app.post('/api/subscription/payments', requireAuth, async (req: AuthRequest, res: Response) => {
  const parsed = paymentSubmitSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Preencha corretamente a referência e os dados do pagamento.' });
    return;
  }
  try {
    const profile = await resolveProfile(req);
    if (!profile.companyId) {
      res.status(400).json({ error: 'Crie ou associe-se a uma empresa primeiro.' });
      return;
    }

    // Validate optional receipt attachment format and decoded size (max 2 MB)
    const { receiptData, receiptMime, receiptName } = parsed.data;
    if (receiptData) {
      if (!receiptMime) {
        res.status(400).json({ error: 'Formato do comprovativo inválido.' });
        return;
      }
      const expectedPrefix = `data:${receiptMime};base64,`;
      if (!receiptData.startsWith(expectedPrefix)) {
        res.status(400).json({ error: 'Tipo de ficheiro do comprovativo não permitido. Use PNG, JPG, WebP ou PDF.' });
        return;
      }
      const base64Body = receiptData.slice(expectedPrefix.length);
      const estimatedBytes = Math.ceil((base64Body.length * 3) / 4);
      if (estimatedBytes > 2 * 1024 * 1024) {
        res.status(400).json({ error: 'O comprovativo deve ter no máximo 2 MB.' });
        return;
      }
    }

    const result = await submitSubscriptionPayment(profile.companyId, profile.id, {
      ...parsed.data,
      receiptName: receiptData ? (receiptName || 'comprovativo').replace(/[^a-zA-Z0-9._-]/g, '_') : undefined,
      receiptMime: receiptData ? receiptMime : undefined,
      receiptData: receiptData || undefined,
    });
    if ('error' in result) {
      res.status(400).json({ error: result.error });
      return;
    }
    const updated = await resolveProfile(req);
    res.status(201).json({ payment: result.payment, user: updated });
  } catch (err) {
    console.error('POST /api/subscription/payments error:', err);
    res.status(500).json({ error: 'Erro ao registar comprovativo de pagamento.' });
  }
});

app.get('/api/subscription/payments/:id/receipt', requireAuth, async (req: AuthRequest, res: Response) => {
  const id = parseIdParam(String(req.params['id']));
  if (!id) {
    res.status(400).json({ error: 'ID inválido.' });
    return;
  }
  try {
    const profile = await resolveProfile(req);
    const receipt = await getSubscriptionPaymentReceipt(id);
    if (!receipt) {
      res.status(404).json({ error: 'Comprovativo não encontrado.' });
      return;
    }
    if (!profile.isPlatformAdmin && profile.companyId !== receipt.companyId) {
      res.status(403).json({ error: 'Sem permissão para aceder a este comprovativo.' });
      return;
    }
    const prefix = `data:${receipt.receiptMime};base64,`;
    const base64Body = receipt.receiptData.startsWith(prefix)
      ? receipt.receiptData.slice(prefix.length)
      : receipt.receiptData;
    const buffer = Buffer.from(base64Body, 'base64');
    res.setHeader('Content-Type', receipt.receiptMime);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${receipt.receiptName.replace(/[^a-zA-Z0-9._-]/g, '_')}"`,
    );
    res.send(buffer);
  } catch (err) {
    console.error('GET /api/subscription/payments/:id/receipt error:', err);
    res.status(500).json({ error: 'Erro ao carregar comprovativo.' });
  }
});

// ==================== COMPANY TEAM MANAGEMENT ====================

app.get('/api/company/team', requireAuth, requireActiveSubscription, async (req: ContextRequest, res: Response) => {
  try {
    const team = await listCompanyTeam(req.profile!.companyId!);
    res.json(team);
  } catch (err) {
    console.error('GET /api/company/team error:', err);
    res.status(500).json({ error: 'Erro ao carregar equipa.' });
  }
});

app.post('/api/company/invites', requireAuth, requireActiveSubscription, async (req: ContextRequest, res: Response) => {
  const profile = req.profile!;
  if (profile.role !== 'owner' && profile.role !== 'manager') {
    res.status(403).json({ error: 'Apenas proprietários ou gestores podem convidar utilizadores.' });
    return;
  }
  const parsed = inviteSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Informe um e-mail válido para convite.' });
    return;
  }
  try {
    const planCode = profile.subscription!.planCode as PlanCode;
    const result = await inviteCompanyMember(profile.companyId!, profile.id, planCode, parsed.data);
    if ('error' in result) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(201).json({ invite: result });
  } catch (err) {
    console.error('POST /api/company/invites error:', err);
    res.status(500).json({ error: 'Erro ao enviar convite.' });
  }
});

app.delete('/api/company/invites/:id', requireAuth, requireActiveSubscription, async (req: ContextRequest, res: Response) => {
  const profile = req.profile!;
  if (profile.role !== 'owner' && profile.role !== 'manager') {
    res.status(403).json({ error: 'Sem permissão para revogar convites.' });
    return;
  }
  const id = parseIdParam(String(req.params['id']));
  if (!id) {
    res.status(400).json({ error: 'ID inválido.' });
    return;
  }
  try {
    const ok = await revokeCompanyInvite(profile.companyId!, id);
    if (!ok) {
      res.status(404).json({ error: 'Convite não encontrado.' });
      return;
    }
    res.json({ deleted: true });
  } catch (err) {
    console.error('DELETE /api/company/invites/:id error:', err);
    res.status(500).json({ error: 'Erro ao revogar convite.' });
  }
});

app.delete('/api/company/members/:id', requireAuth, requireActiveSubscription, async (req: ContextRequest, res: Response) => {
  const profile = req.profile!;
  if (profile.role !== 'owner') {
    res.status(403).json({ error: 'Apenas o proprietário pode remover utilizadores.' });
    return;
  }
  const id = parseIdParam(String(req.params['id']));
  if (!id) {
    res.status(400).json({ error: 'ID inválido.' });
    return;
  }
  try {
    const result = await removeCompanyMember(profile.companyId!, id, profile.id);
    if ('error' in result) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ deleted: true });
  } catch (err) {
    console.error('DELETE /api/company/members/:id error:', err);
    res.status(500).json({ error: 'Erro ao remover utilizador.' });
  }
});

// ==================== BACKUP (PRO PLAN) ====================

app.get('/api/backup', requireAuth, requireActiveSubscription, requireProPlan, async (req: ContextRequest, res: Response) => {
  try {
    const backup = await generateCompanyBackup(req.profile!.companyId!);
    res.json(backup);
  } catch (err) {
    console.error('GET /api/backup error:', err);
    res.status(500).json({ error: 'Erro ao gerar backup completo.' });
  }
});

// ==================== PLATFORM ADMIN (PAYMENT CONFIRMATION) ====================

app.get('/api/admin/overview', requireAuth, requirePlatformAdmin, async (_req: ContextRequest, res: Response) => {
  try {
    const overview = await getAdminOverview();
    res.json(overview);
  } catch (err) {
    console.error('GET /api/admin/overview error:', err);
    res.status(500).json({ error: 'Erro ao carregar painel administrativo.' });
  }
});

app.post('/api/admin/payments/:id/review', requireAuth, requirePlatformAdmin, async (req: ContextRequest, res: Response) => {
  const id = parseIdParam(String(req.params['id']));
  if (!id) {
    res.status(400).json({ error: 'ID de pagamento inválido.' });
    return;
  }
  const parsed = adminReviewSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Ação de revisão inválida.' });
    return;
  }
  try {
    const result = await adminReviewSubscriptionPayment(
      req.profile!.id,
      id,
      parsed.data.action,
      parsed.data.rejectionReason,
    );
    if ('error' in result) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ payment: result });
  } catch (err) {
    console.error('POST /api/admin/payments/:id/review error:', err);
    res.status(500).json({ error: 'Erro ao atualizar pagamento.' });
  }
});

app.post('/api/admin/companies/:id/subscription', requireAuth, requirePlatformAdmin, async (req: ContextRequest, res: Response) => {
  const id = parseIdParam(String(req.params['id']));
  if (!id) {
    res.status(400).json({ error: 'ID de empresa inválido.' });
    return;
  }
  const action = req.body?.action === 'suspender' ? 'suspender' : req.body?.action === 'reativar' ? 'reativar' : null;
  if (!action) {
    res.status(400).json({ error: 'Ação inválida.' });
    return;
  }
  try {
    const result = await adminToggleCompanySuspension(id, action);
    if ('error' in result) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    console.error('POST /api/admin/companies/:id/subscription error:', err);
    res.status(500).json({ error: 'Erro ao atualizar assinatura.' });
  }
});

// ==================== DASHBOARD & REPORTS ====================

app.get('/api/dashboard', requireAuth, requireActiveSubscription, async (req: ContextRequest, res: Response) => {
  try {
    const summary = await getDashboardSummary(req.profile!.companyId!);
    res.json(summary);
  } catch (err) {
    console.error('/api/dashboard error:', err);
    res.status(500).json({ error: 'Erro ao carregar painel.' });
  }
});

app.get('/api/reports', requireAuth, requireActiveSubscription, requireProPlan, async (req: ContextRequest, res: Response) => {
  try {
    const daysRaw = Number(req.query['days'] ?? 30);
    const periodDays = [7, 30, 90, 365].includes(daysRaw) ? daysRaw : 30;
    const report = await getReportData(req.profile!.companyId!, periodDays);
    res.json(report);
  } catch (err) {
    console.error('/api/reports error:', err);
    res.status(500).json({ error: 'Erro ao gerar relatórios financeiros.' });
  }
});

// ==================== PRODUCTS & STOCK ====================

app.get('/api/products', requireAuth, requireActiveSubscription, async (req: ContextRequest, res: Response) => {
  try {
    const items = await listProducts(req.profile!.companyId!);
    res.json({ products: items });
  } catch (err) {
    console.error('GET /api/products error:', err);
    res.status(500).json({ error: 'Erro ao listar produtos.' });
  }
});

app.post('/api/products', requireAuth, requireActiveSubscription, async (req: ContextRequest, res: Response) => {
  const parsed = productCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Verifique os campos do produto antes de salvar.' });
    return;
  }
  try {
    const profile = req.profile!;
    const result = await createProduct(
      profile.companyId!,
      profile.id,
      profile.subscription!.planCode,
      parsed.data,
    );
    if ('error' in result) {
      res.status(403).json({ error: result.error, code: 'PLAN_UPGRADE_REQUIRED' });
      return;
    }
    res.status(201).json({ product: result });
  } catch (err) {
    console.error('POST /api/products error:', err);
    res.status(500).json({ error: 'Erro ao cadastrar produto.' });
  }
});

app.patch('/api/products/:id', requireAuth, requireActiveSubscription, async (req: ContextRequest, res: Response) => {
  const id = parseIdParam(String(req.params['id']));
  if (!id) {
    res.status(400).json({ error: 'ID de produto inválido.' });
    return;
  }
  const parsed = productUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Dados de atualização inválidos.' });
    return;
  }
  try {
    const updated = await updateProduct(req.profile!.companyId!, id, parsed.data);
    if (!updated) {
      res.status(404).json({ error: 'Produto não encontrado.' });
      return;
    }
    res.json({ product: updated });
  } catch (err) {
    console.error('PATCH /api/products/:id error:', err);
    res.status(500).json({ error: 'Erro ao atualizar produto.' });
  }
});

app.delete('/api/products/:id', requireAuth, requireActiveSubscription, async (req: ContextRequest, res: Response) => {
  const id = parseIdParam(String(req.params['id']));
  if (!id) {
    res.status(400).json({ error: 'ID de produto inválido.' });
    return;
  }
  try {
    const ok = await deleteProduct(req.profile!.companyId!, id);
    if (!ok) {
      res.status(404).json({ error: 'Produto não encontrado.' });
      return;
    }
    res.json({ deleted: true });
  } catch (err) {
    console.error('DELETE /api/products/:id error:', err);
    res.status(500).json({ error: 'Erro ao excluir produto.' });
  }
});

app.post('/api/products/:id/stock', requireAuth, requireActiveSubscription, async (req: ContextRequest, res: Response) => {
  const id = parseIdParam(String(req.params['id']));
  if (!id) {
    res.status(400).json({ error: 'ID de produto inválido.' });
    return;
  }
  const parsed = stockAdjustSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Dados de movimentação inválidos.' });
    return;
  }
  try {
    const result = await adjustProductStock(
      req.profile!.companyId!,
      req.profile!.id,
      id,
      parsed.data,
    );
    if ('error' in result) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ product: result });
  } catch (err) {
    console.error('POST /api/products/:id/stock error:', err);
    res.status(500).json({ error: 'Erro ao movimentar estoque.' });
  }
});

app.get('/api/stock-movements', requireAuth, requireActiveSubscription, async (req: ContextRequest, res: Response) => {
  try {
    const movements = await listStockMovements(req.profile!.companyId!);
    res.json({ movements });
  } catch (err) {
    console.error('GET /api/stock-movements error:', err);
    res.status(500).json({ error: 'Erro ao listar movimentações.' });
  }
});

// ==================== CUSTOMERS ====================

app.get('/api/customers', requireAuth, requireActiveSubscription, async (req: ContextRequest, res: Response) => {
  try {
    const items = await listCustomers(req.profile!.companyId!);
    res.json({ customers: items });
  } catch (err) {
    console.error('GET /api/customers error:', err);
    res.status(500).json({ error: 'Erro ao listar clientes.' });
  }
});

app.post('/api/customers', requireAuth, requireActiveSubscription, async (req: ContextRequest, res: Response) => {
  const parsed = customerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Verifique os dados do cliente.' });
    return;
  }
  try {
    const created = await createCustomer(req.profile!.companyId!, req.profile!.id, parsed.data);
    res.status(201).json({ customer: created });
  } catch (err) {
    console.error('POST /api/customers error:', err);
    res.status(500).json({ error: 'Erro ao cadastrar cliente.' });
  }
});

app.delete('/api/customers/:id', requireAuth, requireActiveSubscription, async (req: ContextRequest, res: Response) => {
  const id = parseIdParam(String(req.params['id']));
  if (!id) {
    res.status(400).json({ error: 'ID de cliente inválido.' });
    return;
  }
  try {
    const ok = await deleteCustomer(req.profile!.companyId!, id);
    if (!ok) {
      res.status(404).json({ error: 'Cliente não encontrado.' });
      return;
    }
    res.json({ deleted: true });
  } catch (err) {
    console.error('DELETE /api/customers/:id error:', err);
    res.status(500).json({ error: 'Erro ao remover cliente.' });
  }
});

// ==================== SALES ====================

app.get('/api/sales', requireAuth, requireActiveSubscription, async (req: ContextRequest, res: Response) => {
  try {
    const items = await listSales(req.profile!.companyId!);
    res.json({ sales: items });
  } catch (err) {
    console.error('GET /api/sales error:', err);
    res.status(500).json({ error: 'Erro ao listar vendas.' });
  }
});

app.post('/api/sales', requireAuth, requireActiveSubscription, async (req: ContextRequest, res: Response) => {
  const parsed = saleCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Verifique os itens e pagamento da venda.' });
    return;
  }
  try {
    const result = await createSale(req.profile!.companyId!, req.profile!.id, parsed.data);
    if ('error' in result) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(201).json({ sale: result });
  } catch (err) {
    console.error('POST /api/sales error:', err);
    res.status(500).json({ error: 'Erro ao registrar venda.' });
  }
});

app.post('/api/sales/:id/cancel', requireAuth, requireActiveSubscription, async (req: ContextRequest, res: Response) => {
  const id = parseIdParam(String(req.params['id']));
  if (!id) {
    res.status(400).json({ error: 'ID de venda inválido.' });
    return;
  }
  try {
    const result = await cancelSale(req.profile!.companyId!, req.profile!.id, id);
    if ('error' in result) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ sale: result });
  } catch (err) {
    console.error('POST /api/sales/:id/cancel error:', err);
    res.status(500).json({ error: 'Erro ao cancelar venda.' });
  }
});

// ==================== FINANCIAL ENTRIES (PRO PLAN) ====================

app.get('/api/financial', requireAuth, requireActiveSubscription, requireProPlan, async (req: ContextRequest, res: Response) => {
  try {
    const entries = await listFinancialEntries(req.profile!.companyId!);
    res.json({ entries });
  } catch (err) {
    console.error('GET /api/financial error:', err);
    res.status(500).json({ error: 'Erro ao listar lançamentos financeiros.' });
  }
});

app.post('/api/financial', requireAuth, requireActiveSubscription, requireProPlan, async (req: ContextRequest, res: Response) => {
  const parsed = financialEntrySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Verifique os dados do lançamento financeiro.' });
    return;
  }
  try {
    const created = await createFinancialEntry(req.profile!.companyId!, req.profile!.id, parsed.data);
    res.status(201).json({ entry: created });
  } catch (err) {
    console.error('POST /api/financial error:', err);
    res.status(500).json({ error: 'Erro ao registrar lançamento.' });
  }
});

app.patch('/api/financial/:id/status', requireAuth, requireActiveSubscription, requireProPlan, async (req: ContextRequest, res: Response) => {
  const id = parseIdParam(String(req.params['id']));
  if (!id) {
    res.status(400).json({ error: 'ID de lançamento inválido.' });
    return;
  }
  const parsed = financialStatusSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Status inválido.' });
    return;
  }
  try {
    const updated = await toggleFinancialEntryStatus(req.profile!.companyId!, id, parsed.data.status);
    if (!updated) {
      res.status(404).json({ error: 'Lançamento não encontrado.' });
      return;
    }
    res.json({ entry: updated });
  } catch (err) {
    console.error('PATCH /api/financial/:id/status error:', err);
    res.status(500).json({ error: 'Erro ao atualizar status do lançamento.' });
  }
});

app.delete('/api/financial/:id', requireAuth, requireActiveSubscription, requireProPlan, async (req: ContextRequest, res: Response) => {
  const id = parseIdParam(String(req.params['id']));
  if (!id) {
    res.status(400).json({ error: 'ID de lançamento inválido.' });
    return;
  }
  try {
    const result = await deleteFinancialEntry(req.profile!.companyId!, id);
    if (typeof result === 'object' && 'error' in result) {
      res.status(400).json({ error: result.error });
      return;
    }
    if (!result) {
      res.status(404).json({ error: 'Lançamento não encontrado.' });
      return;
    }
    res.json({ deleted: true });
  } catch (err) {
    console.error('DELETE /api/financial/:id error:', err);
    res.status(500).json({ error: 'Erro ao excluir lançamento.' });
  }
});

// ==================== BLIND CASH CLOSURES (BÁSICO & PROFISSIONAL) ====================

app.get('/api/cash-closures', requireAuth, requireActiveSubscription, async (req: ContextRequest, res: Response) => {
  try {
    const data = await listCashClosures(req.profile!.companyId!, req.profile!.role);
    res.json(data);
  } catch (err) {
    console.error('GET /api/cash-closures error:', err);
    res.status(500).json({ error: 'Erro ao carregar fechos de caixa.' });
  }
});

app.post('/api/cash-closures', requireAuth, requireActiveSubscription, async (req: ContextRequest, res: Response) => {
  const parsed = cashClosureSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Verifique os valores declarados para o fecho de caixa.' });
    return;
  }
  try {
    const closedByName =
      req.profile!.displayName || req.profile!.email || 'Operador';
    const closure = await createCashClosure(
      req.profile!.companyId!,
      req.profile!.id,
      closedByName,
      parsed.data,
    );
    res.status(201).json({ closure });
  } catch (err) {
    console.error('POST /api/cash-closures error:', err);
    res.status(500).json({ error: 'Erro ao registar fecho de caixa.' });
  }
});

// ==================== DAILY EXCHANGE RATES (PRO PLAN) ====================

app.get('/api/exchange-rates', requireAuth, requireActiveSubscription, requireProPlan, async (req: ContextRequest, res: Response) => {
  try {
    const data = await getExchangeRates(req.profile!.companyId!);
    res.json(data);
  } catch (err) {
    console.error('GET /api/exchange-rates error:', err);
    res.status(500).json({ error: 'Erro ao carregar taxas de câmbio.' });
  }
});

app.post('/api/exchange-rates', requireAuth, requireActiveSubscription, requireProPlan, async (req: ContextRequest, res: Response) => {
  const profile = req.profile!;
  if (profile.role !== 'owner' && profile.role !== 'manager') {
    res.status(403).json({ error: 'Apenas proprietários ou gestores podem atualizar a taxa de câmbio.' });
    return;
  }
  const parsed = exchangeRateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Informe taxas de câmbio válidas maiores que zero.' });
    return;
  }
  try {
    const rate = await createExchangeRate(profile.companyId!, profile.id, parsed.data);
    res.status(201).json({ rate });
  } catch (err) {
    console.error('POST /api/exchange-rates error:', err);
    res.status(500).json({ error: 'Erro ao salvar taxa de câmbio.' });
  }
});

// ==================== INVENTORY RUPTURE FORECAST (PRO PLAN) ====================

app.get('/api/inventory/forecast', requireAuth, requireActiveSubscription, requireProPlan, async (req: ContextRequest, res: Response) => {
  try {
    const forecast = await getInventoryForecast(req.profile!.companyId!);
    res.json(forecast);
  } catch (err) {
    console.error('GET /api/inventory/forecast error:', err);
    res.status(500).json({ error: 'Erro ao calcular previsão de ruptura de estoque.' });
  }
});

// ==================== VITE / STATIC SERVING ====================

async function startServer() {
  const isProd = process.env['NODE_ENV'] === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CaixaFlux server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
