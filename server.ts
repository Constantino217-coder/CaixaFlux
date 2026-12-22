import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  adjustProductStock,
  cancelSale,
  createCustomer,
  createFinancialEntry,
  createProduct,
  createSale,
  deleteCustomer,
  deleteFinancialEntry,
  deleteProduct,
  getDashboardSummary,
  getOrCreateUser,
  getReportData,
  listCustomers,
  listFinancialEntries,
  listProducts,
  listSales,
  listStockMovements,
  seedSampleDataForUser,
  toggleFinancialEntryStatus,
  updateProduct,
  updateUserSettings,
} from './src/db/queries.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env['PORT'] ?? 3000);

app.use(express.json({ limit: '1mb' }));

// Health check (unauthenticated)
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok' });
});

// Helper to resolve local DB user id from verified Firebase UID
async function resolveUser(req: AuthRequest) {
  const uid = req.user!.uid;
  const email = req.user!.email ?? '';
  const name = typeof req.user!.name === 'string' ? req.user!.name : null;
  return await getOrCreateUser(uid, email, name);
}

// Validation schemas
const settingsSchema = z.object({
  businessName: z.string().min(1).max(120).optional(),
  currency: z.enum(['BRL', 'EUR', 'USD']).optional(),
});

const productCreateSchema = z.object({
  sku: z.string().min(1).max(40),
  name: z.string().min(1).max(160),
  category: z.string().min(1).max(80),
  unit: z.string().min(1).max(16).default('un'),
  costPrice: z.coerce.number().min(0).max(9999999),
  salePrice: z.coerce.number().min(0).max(9999999),
  stockQuantity: z.coerce.number().int().min(0).max(1000000).default(0),
  minStock: z.coerce.number().int().min(0).max(1000000).default(5),
});

const productUpdateSchema = z.object({
  sku: z.string().min(1).max(40).optional(),
  name: z.string().min(1).max(160).optional(),
  category: z.string().min(1).max(80).optional(),
  unit: z.string().min(1).max(16).optional(),
  costPrice: z.coerce.number().min(0).max(9999999).optional(),
  salePrice: z.coerce.number().min(0).max(9999999).optional(),
  minStock: z.coerce.number().int().min(0).max(1000000).optional(),
  active: z.boolean().optional(),
});

const stockAdjustSchema = z.object({
  type: z.enum(['entrada', 'saida', 'ajuste']),
  quantity: z.coerce.number().int().min(0).max(1000000),
  reason: z.string().min(1).max(200),
  unitCost: z.coerce.number().min(0).max(9999999).optional(),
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
    'pix',
    'cartao_credito',
    'cartao_debito',
    'dinheiro',
    'transferencia',
  ]),
  discount: z.coerce.number().min(0).max(9999999).default(0),
  notes: z.string().max(400).optional(),
  items: z
    .array(
      z.object({
        productId: z.number().int().positive(),
        quantity: z.number().int().positive().max(100000),
        unitPrice: z.number().min(0).max(9999999).optional(),
      }),
    )
    .min(1)
    .max(100),
});

const financialEntrySchema = z.object({
  type: z.enum(['receita', 'despesa']),
  category: z.string().min(1).max(80),
  description: z.string().min(1).max(220),
  amount: z.coerce.number().positive().max(9999999),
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

// ==================== ME & SETTINGS ====================

app.get('/api/me', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    res.json({ user });
  } catch (err) {
    console.error('/api/me error:', err);
    res.status(500).json({ error: 'Erro ao carregar perfil.' });
  }
});

app.patch('/api/me', requireAuth, async (req: AuthRequest, res: Response) => {
  const parsed = settingsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Dados de configuração inválidos.' });
    return;
  }
  try {
    const user = await resolveUser(req);
    const updated = await updateUserSettings(user.id, parsed.data);
    res.json({ user: updated });
  } catch (err) {
    console.error('PATCH /api/me error:', err);
    res.status(500).json({ error: 'Erro ao atualizar configurações.' });
  }
});

// ==================== DASHBOARD & REPORTS ====================

app.get('/api/dashboard', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const summary = await getDashboardSummary(user.id);
    res.json(summary);
  } catch (err) {
    console.error('/api/dashboard error:', err);
    res.status(500).json({ error: 'Erro ao carregar painel.' });
  }
});

app.get('/api/reports', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const daysRaw = Number(req.query['days'] ?? 30);
    const periodDays = [7, 30, 90, 365].includes(daysRaw) ? daysRaw : 30;
    const report = await getReportData(user.id, periodDays);
    res.json(report);
  } catch (err) {
    console.error('/api/reports error:', err);
    res.status(500).json({ error: 'Erro ao gerar relatórios financeiros.' });
  }
});

app.post('/api/seed', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const result = await seedSampleDataForUser(user.id);
    res.json(result);
  } catch (err) {
    console.error('/api/seed error:', err);
    res.status(500).json({ error: 'Erro ao carregar dados de exemplo.' });
  }
});

// ==================== PRODUCTS & STOCK ====================

app.get('/api/products', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const items = await listProducts(user.id);
    res.json({ products: items });
  } catch (err) {
    console.error('GET /api/products error:', err);
    res.status(500).json({ error: 'Erro ao listar produtos.' });
  }
});

app.post('/api/products', requireAuth, async (req: AuthRequest, res: Response) => {
  const parsed = productCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Verifique os campos do produto antes de salvar.' });
    return;
  }
  try {
    const user = await resolveUser(req);
    const created = await createProduct(user.id, parsed.data);
    res.status(201).json({ product: created });
  } catch (err) {
    console.error('POST /api/products error:', err);
    res.status(500).json({ error: 'Erro ao cadastrar produto.' });
  }
});

app.patch('/api/products/:id', requireAuth, async (req: AuthRequest, res: Response) => {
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
    const user = await resolveUser(req);
    const updated = await updateProduct(user.id, id, parsed.data);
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

app.delete('/api/products/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  const id = parseIdParam(String(req.params['id']));
  if (!id) {
    res.status(400).json({ error: 'ID de produto inválido.' });
    return;
  }
  try {
    const user = await resolveUser(req);
    const ok = await deleteProduct(user.id, id);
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

app.post('/api/products/:id/stock', requireAuth, async (req: AuthRequest, res: Response) => {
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
    const user = await resolveUser(req);
    const result = await adjustProductStock(user.id, id, parsed.data);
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

app.get('/api/stock-movements', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const movements = await listStockMovements(user.id);
    res.json({ movements });
  } catch (err) {
    console.error('GET /api/stock-movements error:', err);
    res.status(500).json({ error: 'Erro ao listar movimentações.' });
  }
});

// ==================== CUSTOMERS ====================

app.get('/api/customers', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const items = await listCustomers(user.id);
    res.json({ customers: items });
  } catch (err) {
    console.error('GET /api/customers error:', err);
    res.status(500).json({ error: 'Erro ao listar clientes.' });
  }
});

app.post('/api/customers', requireAuth, async (req: AuthRequest, res: Response) => {
  const parsed = customerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Verifique os dados do cliente.' });
    return;
  }
  try {
    const user = await resolveUser(req);
    const created = await createCustomer(user.id, parsed.data);
    res.status(201).json({ customer: created });
  } catch (err) {
    console.error('POST /api/customers error:', err);
    res.status(500).json({ error: 'Erro ao cadastrar cliente.' });
  }
});

app.delete('/api/customers/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  const id = parseIdParam(String(req.params['id']));
  if (!id) {
    res.status(400).json({ error: 'ID de cliente inválido.' });
    return;
  }
  try {
    const user = await resolveUser(req);
    const ok = await deleteCustomer(user.id, id);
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

app.get('/api/sales', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const items = await listSales(user.id);
    res.json({ sales: items });
  } catch (err) {
    console.error('GET /api/sales error:', err);
    res.status(500).json({ error: 'Erro ao listar vendas.' });
  }
});

app.post('/api/sales', requireAuth, async (req: AuthRequest, res: Response) => {
  const parsed = saleCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Verifique os itens e pagamento da venda.' });
    return;
  }
  try {
    const user = await resolveUser(req);
    const result = await createSale(user.id, parsed.data);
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

app.post('/api/sales/:id/cancel', requireAuth, async (req: AuthRequest, res: Response) => {
  const id = parseIdParam(String(req.params['id']));
  if (!id) {
    res.status(400).json({ error: 'ID de venda inválido.' });
    return;
  }
  try {
    const user = await resolveUser(req);
    const result = await cancelSale(user.id, id);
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

// ==================== FINANCIAL ENTRIES ====================

app.get('/api/financial', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const entries = await listFinancialEntries(user.id);
    res.json({ entries });
  } catch (err) {
    console.error('GET /api/financial error:', err);
    res.status(500).json({ error: 'Erro ao listar lançamentos financeiros.' });
  }
});

app.post('/api/financial', requireAuth, async (req: AuthRequest, res: Response) => {
  const parsed = financialEntrySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Verifique os dados do lançamento financeiro.' });
    return;
  }
  try {
    const user = await resolveUser(req);
    const created = await createFinancialEntry(user.id, parsed.data);
    res.status(201).json({ entry: created });
  } catch (err) {
    console.error('POST /api/financial error:', err);
    res.status(500).json({ error: 'Erro ao registrar lançamento.' });
  }
});

app.patch('/api/financial/:id/status', requireAuth, async (req: AuthRequest, res: Response) => {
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
    const user = await resolveUser(req);
    const updated = await toggleFinancialEntryStatus(user.id, id, parsed.data.status);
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

app.delete('/api/financial/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  const id = parseIdParam(String(req.params['id']));
  if (!id) {
    res.status(400).json({ error: 'ID de lançamento inválido.' });
    return;
  }
  try {
    const user = await resolveUser(req);
    const result = await deleteFinancialEntry(user.id, id);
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
