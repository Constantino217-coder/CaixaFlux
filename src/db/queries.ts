import { and, desc, eq, gt, gte, inArray, isNull, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  cashClosures,
  companies,
  companyInvites,
  customers,
  exchangeRates,
  financialEntries,
  products,
  saleItems,
  sales,
  stockMovements,
  subscriptionPayments,
  subscriptions,
  users,
} from './schema.ts';
import type {
  AdminOverview,
  CashClosure,
  CompanyInfo,
  CompanyInvite,
  CompanyMember,
  CompanyRole,
  CurrencyCode,
  DashboardSummary,
  ExchangeRate,
  FinancialEntry,
  FinancialStatus,
  FinancialType,
  MovementType,
  PaymentMethod,
  PlanCode,
  Product,
  ReportData,
  Sale,
  SaleItem,
  SaleStatus,
  StockForecastItem,
  StockMovement,
  StockRiskLevel,
  SubscriptionInfo,
  SubscriptionPayment,
  SubscriptionPaymentMethod,
  SubscriptionPaymentStatus,
  SubscriptionStatus,
  UserProfile,
} from '../shared/types.ts';
import { PAYMENT_METHOD_SHORT, SUBSCRIPTION_PLANS } from '../shared/types.ts';

const PLATFORM_ADMIN_EMAILS = [
  'machadoandy2007@gmail.com',
  'nullgroupoficial@gmail.com',
];

function toNum(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function toFixed2(n: number): string {
  return (Number.isFinite(n) ? n : 0).toFixed(2);
}

function isoDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function shortDateLabel(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}`;
}

function mapCompany(row: typeof companies.$inferSelect): CompanyInfo {
  return {
    id: row.id,
    name: row.name,
    nif: row.nif,
    phone: row.phone,
    email: row.email,
    currency: (row.currency as CurrencyCode) || 'AOA',
    createdAt: row.createdAt.toISOString(),
  };
}

function mapSubscription(row: typeof subscriptions.$inferSelect): SubscriptionInfo {
  const now = Date.now();
  const expiresMs = row.expiresAt ? row.expiresAt.getTime() : null;
  const isCurrentlyActive =
    row.status === 'ativa' && expiresMs !== null && expiresMs > now;
  const effectiveStatus: SubscriptionStatus =
    row.status === 'ativa' && expiresMs !== null && expiresMs <= now
      ? 'expirada'
      : (row.status as SubscriptionStatus);
  const daysRemaining =
    expiresMs !== null && expiresMs > now
      ? Math.ceil((expiresMs - now) / (1000 * 60 * 60 * 24))
      : 0;

  return {
    id: row.id,
    companyId: row.companyId,
    planCode: row.planCode as PlanCode,
    status: effectiveStatus,
    priceAmount: toNum(row.priceAmount),
    currency: (row.currency as CurrencyCode) || 'AOA',
    billingCycle: row.billingCycle,
    startedAt: row.startedAt ? row.startedAt.toISOString() : null,
    expiresAt: row.expiresAt ? row.expiresAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    isCurrentlyActive,
    daysRemaining: expiresMs !== null ? daysRemaining : null,
  };
}

const paymentListSelect = {
  id: subscriptionPayments.id,
  companyId: subscriptionPayments.companyId,
  subscriptionId: subscriptionPayments.subscriptionId,
  planCode: subscriptionPayments.planCode,
  amount: subscriptionPayments.amount,
  currency: subscriptionPayments.currency,
  paymentMethod: subscriptionPayments.paymentMethod,
  referenceCode: subscriptionPayments.referenceCode,
  payerName: subscriptionPayments.payerName,
  notes: subscriptionPayments.notes,
  status: subscriptionPayments.status,
  reviewedAt: subscriptionPayments.reviewedAt,
  rejectionReason: subscriptionPayments.rejectionReason,
  receiptName: subscriptionPayments.receiptName,
  receiptMime: subscriptionPayments.receiptMime,
  hasReceipt: sql<boolean>`${subscriptionPayments.receiptData} IS NOT NULL`,
  createdAt: subscriptionPayments.createdAt,
};

function mapSubscriptionPayment(
  row: {
    id: number;
    companyId: number;
    subscriptionId: number;
    planCode: string;
    amount: string | number;
    currency: string;
    paymentMethod: string;
    referenceCode: string;
    payerName: string;
    notes: string | null;
    status: string;
    reviewedAt: Date | null;
    rejectionReason: string | null;
    receiptName?: string | null;
    receiptMime?: string | null;
    hasReceipt?: boolean;
    receiptData?: string | null;
    createdAt: Date;
  },
  companyName?: string,
): SubscriptionPayment {
  const hasReceipt =
    typeof row.hasReceipt === 'boolean'
      ? row.hasReceipt
      : Boolean(row.receiptData);
  return {
    id: row.id,
    companyId: row.companyId,
    ...(companyName ? { companyName } : {}),
    subscriptionId: row.subscriptionId,
    planCode: row.planCode as PlanCode,
    amount: toNum(row.amount),
    currency: (row.currency as CurrencyCode) || 'AOA',
    paymentMethod: row.paymentMethod as SubscriptionPaymentMethod,
    referenceCode: row.referenceCode,
    payerName: row.payerName,
    notes: row.notes,
    status: row.status as SubscriptionPaymentStatus,
    reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : null,
    rejectionReason: row.rejectionReason,
    hasReceipt,
    receiptName: row.receiptName ?? null,
    receiptMime: row.receiptMime ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

function mapProduct(row: typeof products.$inferSelect): Product {
  return {
    id: row.id,
    sku: row.sku,
    name: row.name,
    category: row.category,
    unit: row.unit,
    costPrice: toNum(row.costPrice),
    salePrice: toNum(row.salePrice),
    stockQuantity: row.stockQuantity,
    minStock: row.minStock,
    active: row.active,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function mapFinancialEntry(row: typeof financialEntries.$inferSelect): FinancialEntry {
  return {
    id: row.id,
    saleId: row.saleId,
    type: row.type as FinancialType,
    category: row.category,
    description: row.description,
    amount: toNum(row.amount),
    paymentMethod: row.paymentMethod,
    status: row.status as FinancialStatus,
    dueDate: row.dueDate,
    paidDate: row.paidDate,
    createdAt: row.createdAt.toISOString(),
  };
}

function wrapDbError(context: string, error: unknown): never {
  console.error(`Database error [${context}]:`, error);
  throw new Error('Não foi possível concluir a operação no banco de dados. Tente novamente.', {
    cause: error,
  });
}

// ==================== USER, COMPANY & AUTH CONTEXT ====================

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName?: string | null,
  emailVerified = false,
): Promise<UserProfile> {
  try {
    const normalizedEmail = email.trim().toLowerCase();
    const shouldBeAdmin = emailVerified && PLATFORM_ADMIN_EMAILS.includes(normalizedEmail);

    const existingRows = await db
      .select()
      .from(users)
      .where(eq(users.uid, uid))
      .limit(1);

    let u: typeof users.$inferSelect;
    if (existingRows.length === 0) {
      const inserted = await db
        .insert(users)
        .values({
          uid,
          email: normalizedEmail,
          displayName: displayName ?? null,
          currency: 'AOA',
          role: 'owner',
          isPlatformAdmin: shouldBeAdmin,
        })
        .onConflictDoUpdate({
          target: users.uid,
          set: {
            email: normalizedEmail,
            ...(displayName ? { displayName } : {}),
            ...(shouldBeAdmin ? { isPlatformAdmin: true } : {}),
          },
        })
        .returning();
      u = inserted[0];
    } else {
      const current = existingRows[0];
      if (
        current.email !== normalizedEmail ||
        (displayName && current.displayName !== displayName) ||
        (shouldBeAdmin && !current.isPlatformAdmin)
      ) {
        const updated = await db
          .update(users)
          .set({
            email: normalizedEmail,
            ...(displayName ? { displayName } : {}),
            ...(shouldBeAdmin ? { isPlatformAdmin: true } : {}),
          })
          .where(eq(users.id, current.id))
          .returning();
        u = updated[0];
      } else {
        u = current;
      }
    }

    let company: CompanyInfo | null = null;
    let subscription: SubscriptionInfo | null = null;
    let pendingPayment: SubscriptionPayment | null = null;

    if (u.companyId) {
      const [compRow] = await db
        .select()
        .from(companies)
        .where(eq(companies.id, u.companyId))
        .limit(1);
      if (compRow) {
        company = mapCompany(compRow);
      }

      const [subRow] = await db
        .select()
        .from(subscriptions)
        .where(eq(subscriptions.companyId, u.companyId))
        .orderBy(desc(subscriptions.createdAt), desc(subscriptions.id))
        .limit(1);
      if (subRow) {
        subscription = mapSubscription(subRow);
      }

      const [payRow] = await db
        .select(paymentListSelect)
        .from(subscriptionPayments)
        .where(
          and(
            eq(subscriptionPayments.companyId, u.companyId),
            eq(subscriptionPayments.status, 'pendente'),
          ),
        )
        .orderBy(desc(subscriptionPayments.createdAt))
        .limit(1);
      if (payRow) {
        pendingPayment = mapSubscriptionPayment(payRow, company?.name);
      }
    }

    // Check pending invites addressed to this user's email
    const inviteRows = await db
      .select({
        id: companyInvites.id,
        companyId: companyInvites.companyId,
        companyName: companies.name,
        email: companyInvites.email,
        role: companyInvites.role,
        status: companyInvites.status,
        createdAt: companyInvites.createdAt,
      })
      .from(companyInvites)
      .innerJoin(companies, eq(companyInvites.companyId, companies.id))
      .where(
        and(
          eq(companyInvites.email, normalizedEmail),
          eq(companyInvites.status, 'pendente'),
        ),
      );

    const pendingInvitesForUser: CompanyInvite[] = inviteRows.map((i) => ({
      id: i.id,
      companyId: i.companyId,
      companyName: i.companyName,
      email: i.email,
      role: i.role as 'manager' | 'seller',
      status: i.status as 'pendente' | 'aceite' | 'revogado',
      createdAt: i.createdAt.toISOString(),
    }));

    return {
      id: u.id,
      uid: u.uid,
      email: u.email,
      displayName: u.displayName,
      businessName: company?.name ?? u.businessName,
      currency: company?.currency ?? ((u.currency as CurrencyCode) || 'AOA'),
      companyId: u.companyId,
      role: (u.role as CompanyRole) || 'owner',
      isPlatformAdmin: u.isPlatformAdmin || shouldBeAdmin,
      company,
      subscription,
      pendingPayment,
      pendingInvitesForUser,
    };
  } catch (error) {
    wrapDbError('getOrCreateUser', error);
  }
}

export async function createCompanyForUser(
  userId: number,
  input: {
    name: string;
    nif?: string;
    phone?: string;
    email?: string;
    currency: CurrencyCode;
    planCode: PlanCode;
  },
): Promise<{ company: CompanyInfo; subscription: SubscriptionInfo }> {
  try {
    return await db.transaction(async (tx) => {
      const [createdCompany] = await tx
        .insert(companies)
        .values({
          name: input.name.trim(),
          nif: input.nif?.trim() || null,
          phone: input.phone?.trim() || null,
          email: input.email?.trim() || null,
          currency: input.currency,
        })
        .returning();

      await tx
        .update(users)
        .set({
          companyId: createdCompany.id,
          businessName: createdCompany.name,
          currency: createdCompany.currency,
          role: 'owner',
        })
        .where(eq(users.id, userId));

      // Attach any legacy single-user rows created before multi-tenant upgrade
      await Promise.all([
        tx
          .update(products)
          .set({ companyId: createdCompany.id })
          .where(and(eq(products.userId, userId), isNull(products.companyId))),
        tx
          .update(stockMovements)
          .set({ companyId: createdCompany.id })
          .where(and(eq(stockMovements.userId, userId), isNull(stockMovements.companyId))),
        tx
          .update(customers)
          .set({ companyId: createdCompany.id })
          .where(and(eq(customers.userId, userId), isNull(customers.companyId))),
        tx
          .update(sales)
          .set({ companyId: createdCompany.id })
          .where(and(eq(sales.userId, userId), isNull(sales.companyId))),
        tx
          .update(financialEntries)
          .set({ companyId: createdCompany.id })
          .where(and(eq(financialEntries.userId, userId), isNull(financialEntries.companyId))),
      ]);

      const plan = SUBSCRIPTION_PLANS[input.planCode];
      const [createdSub] = await tx
        .insert(subscriptions)
        .values({
          companyId: createdCompany.id,
          planCode: plan.code,
          status: 'pendente', // Rule 4: NEVER active until payment is confirmed!
          priceAmount: toFixed2(plan.monthlyPriceAOA),
          currency: 'AOA',
          billingCycle: 'mensal',
        })
        .returning();

      return {
        company: mapCompany(createdCompany),
        subscription: mapSubscription(createdSub),
      };
    });
  } catch (error) {
    wrapDbError('createCompanyForUser', error);
  }
}

export async function updateCompanySettings(
  companyId: number,
  userId: number,
  payload: { businessName?: string; currency?: CurrencyCode; nif?: string; phone?: string },
) {
  try {
    await db.transaction(async (tx) => {
      await tx
        .update(companies)
        .set({
          ...(payload.businessName !== undefined ? { name: payload.businessName.trim() } : {}),
          ...(payload.currency !== undefined ? { currency: payload.currency } : {}),
          ...(payload.nif !== undefined ? { nif: payload.nif.trim() || null } : {}),
          ...(payload.phone !== undefined ? { phone: payload.phone.trim() || null } : {}),
        })
        .where(eq(companies.id, companyId));

      if (payload.businessName !== undefined || payload.currency !== undefined) {
        await tx
          .update(users)
          .set({
            ...(payload.businessName !== undefined ? { businessName: payload.businessName.trim() } : {}),
            ...(payload.currency !== undefined ? { currency: payload.currency } : {}),
          })
          .where(eq(users.id, userId));
      }
    });
  } catch (error) {
    wrapDbError('updateCompanySettings', error);
  }
}

// ==================== SUBSCRIPTIONS & MANUAL PAYMENTS ====================

export async function listCompanyPayments(companyId: number): Promise<SubscriptionPayment[]> {
  try {
    const rows = await db
      .select(paymentListSelect)
      .from(subscriptionPayments)
      .where(eq(subscriptionPayments.companyId, companyId))
      .orderBy(desc(subscriptionPayments.createdAt), desc(subscriptionPayments.id));
    return rows.map((r) => mapSubscriptionPayment(r));
  } catch (error) {
    wrapDbError('listCompanyPayments', error);
  }
}

export async function getSubscriptionPaymentReceipt(paymentId: number): Promise<{
  companyId: number;
  receiptName: string;
  receiptMime: string;
  receiptData: string;
} | null> {
  try {
    const [row] = await db
      .select({
        companyId: subscriptionPayments.companyId,
        receiptName: subscriptionPayments.receiptName,
        receiptMime: subscriptionPayments.receiptMime,
        receiptData: subscriptionPayments.receiptData,
      })
      .from(subscriptionPayments)
      .where(eq(subscriptionPayments.id, paymentId))
      .limit(1);
    if (!row || !row.receiptData || !row.receiptMime) return null;
    return {
      companyId: row.companyId,
      receiptName: row.receiptName || 'comprovativo',
      receiptMime: row.receiptMime,
      receiptData: row.receiptData,
    };
  } catch (error) {
    wrapDbError('getSubscriptionPaymentReceipt', error);
  }
}

export async function submitSubscriptionPayment(
  companyId: number,
  userId: number,
  input: {
    planCode: PlanCode;
    paymentMethod: SubscriptionPaymentMethod;
    referenceCode: string;
    payerName: string;
    notes?: string;
    receiptName?: string;
    receiptMime?: string;
    receiptData?: string;
  },
): Promise<{ payment: SubscriptionPayment; subscription: SubscriptionInfo } | { error: string }> {
  try {
    return await db.transaction(async (tx) => {
      const plan = SUBSCRIPTION_PLANS[input.planCode];

      // Prevent duplicate pending payments for same company
      const existingPending = await tx
        .select()
        .from(subscriptionPayments)
        .where(
          and(
            eq(subscriptionPayments.companyId, companyId),
            eq(subscriptionPayments.status, 'pendente'),
          ),
        )
        .limit(1);

      if (existingPending.length > 0) {
        return {
          error:
            'Já existe um comprovativo de pagamento pendente de confirmação administrativa para esta empresa.',
        };
      }

      // Find latest subscription or create a pending one
      const existingSubs = await tx
        .select()
        .from(subscriptions)
        .where(eq(subscriptions.companyId, companyId))
        .orderBy(desc(subscriptions.createdAt), desc(subscriptions.id))
        .limit(1);

      let subRow = existingSubs[0];
      if (!subRow) {
        const [createdSub] = await tx
          .insert(subscriptions)
          .values({
            companyId,
            planCode: plan.code,
            status: 'pendente',
            priceAmount: toFixed2(plan.monthlyPriceAOA),
            currency: 'AOA',
            billingCycle: 'mensal',
          })
          .returning();
        subRow = createdSub;
      }

      const [createdPayment] = await tx
        .insert(subscriptionPayments)
        .values({
          companyId,
          subscriptionId: subRow.id,
          submittedByUserId: userId,
          planCode: plan.code,
          amount: toFixed2(plan.monthlyPriceAOA),
          currency: 'AOA',
          paymentMethod: input.paymentMethod,
          referenceCode: input.referenceCode.trim(),
          payerName: input.payerName.trim(),
          notes: input.notes?.trim() || null,
          receiptName: input.receiptName?.trim() || null,
          receiptMime: input.receiptMime?.trim() || null,
          receiptData: input.receiptData || null,
          status: 'pendente', // ALWAYS pending until admin confirms!
        })
        .returning();

      return {
        payment: mapSubscriptionPayment(createdPayment),
        subscription: mapSubscription(subRow),
      };
    });
  } catch (error) {
    wrapDbError('submitSubscriptionPayment', error);
  }
}

// ==================== COMPANY TEAM & INVITES ====================

export async function listCompanyTeam(companyId: number): Promise<{
  members: CompanyMember[];
  invites: CompanyInvite[];
}> {
  try {
    const [memberRows, inviteRows] = await Promise.all([
      db
        .select({
          id: users.id,
          email: users.email,
          displayName: users.displayName,
          role: users.role,
          createdAt: users.createdAt,
        })
        .from(users)
        .where(eq(users.companyId, companyId))
        .orderBy(users.createdAt),
      db
        .select()
        .from(companyInvites)
        .where(
          and(
            eq(companyInvites.companyId, companyId),
            eq(companyInvites.status, 'pendente'),
          ),
        )
        .orderBy(desc(companyInvites.createdAt)),
    ]);

    return {
      members: memberRows.map((m) => ({
        id: m.id,
        email: m.email,
        displayName: m.displayName,
        role: m.role as CompanyRole,
        createdAt: m.createdAt.toISOString(),
      })),
      invites: inviteRows.map((i) => ({
        id: i.id,
        companyId: i.companyId,
        email: i.email,
        role: i.role as 'manager' | 'seller',
        status: i.status as 'pendente' | 'aceite' | 'revogado',
        createdAt: i.createdAt.toISOString(),
      })),
    };
  } catch (error) {
    wrapDbError('listCompanyTeam', error);
  }
}

export async function inviteCompanyMember(
  companyId: number,
  invitedByUserId: number,
  planCode: PlanCode,
  input: { email: string; role: 'manager' | 'seller' },
): Promise<CompanyInvite | { error: string }> {
  try {
    const normalizedEmail = input.email.trim().toLowerCase();
    const maxUsers = SUBSCRIPTION_PLANS[planCode].maxUsers;

    const [membersCountRow, pendingInvitesCountRow] = await Promise.all([
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(users)
        .where(eq(users.companyId, companyId)),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(companyInvites)
        .where(
          and(
            eq(companyInvites.companyId, companyId),
            eq(companyInvites.status, 'pendente'),
          ),
        ),
    ]);

    const currentTotal =
      (membersCountRow[0]?.count ?? 0) + (pendingInvitesCountRow[0]?.count ?? 0);
    if (currentTotal >= maxUsers) {
      return {
        error: `Limite de ${maxUsers} utilizadores do plano ${SUBSCRIPTION_PLANS[planCode].name} atingido. Faça upgrade para o plano Profissional.`,
      };
    }

    const existingMember = await db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.companyId, companyId), eq(users.email, normalizedEmail)))
      .limit(1);
    if (existingMember.length > 0) {
      return { error: 'Este e-mail já faz parte da sua empresa.' };
    }

    const existingInvite = await db
      .select({ id: companyInvites.id })
      .from(companyInvites)
      .where(
        and(
          eq(companyInvites.companyId, companyId),
          eq(companyInvites.email, normalizedEmail),
          eq(companyInvites.status, 'pendente'),
        ),
      )
      .limit(1);
    if (existingInvite.length > 0) {
      return { error: 'Já existe um convite pendente para este e-mail.' };
    }

    const [created] = await db
      .insert(companyInvites)
      .values({
        companyId,
        email: normalizedEmail,
        role: input.role,
        status: 'pendente',
        invitedByUserId,
      })
      .returning();

    return {
      id: created.id,
      companyId: created.companyId,
      email: created.email,
      role: created.role as 'manager' | 'seller',
      status: created.status as 'pendente' | 'aceite' | 'revogado',
      createdAt: created.createdAt.toISOString(),
    };
  } catch (error) {
    wrapDbError('inviteCompanyMember', error);
  }
}

export async function revokeCompanyInvite(companyId: number, inviteId: number): Promise<boolean> {
  try {
    const updated = await db
      .update(companyInvites)
      .set({ status: 'revogado' })
      .where(
        and(
          eq(companyInvites.id, inviteId),
          eq(companyInvites.companyId, companyId),
          eq(companyInvites.status, 'pendente'),
        ),
      )
      .returning({ id: companyInvites.id });
    return updated.length > 0;
  } catch (error) {
    wrapDbError('revokeCompanyInvite', error);
  }
}

export async function removeCompanyMember(
  companyId: number,
  targetUserId: number,
  actorUserId: number,
): Promise<{ ok: true } | { error: string }> {
  try {
    if (targetUserId === actorUserId) {
      return { error: 'Não pode remover a si próprio.' };
    }
    const [target] = await db
      .select()
      .from(users)
      .where(and(eq(users.id, targetUserId), eq(users.companyId, companyId)))
      .limit(1);
    if (!target) return { error: 'Utilizador não encontrado na empresa.' };
    if (target.role === 'owner') return { error: 'O proprietário não pode ser removido.' };

    await db
      .update(users)
      .set({ companyId: null, role: 'owner' })
      .where(and(eq(users.id, targetUserId), eq(users.companyId, companyId)));
    return { ok: true };
  } catch (error) {
    wrapDbError('removeCompanyMember', error);
  }
}

export async function acceptCompanyInvite(
  userId: number,
  userEmail: string,
  inviteId: number,
): Promise<{ ok: true } | { error: string }> {
  try {
    const normalizedEmail = userEmail.trim().toLowerCase();
    return await db.transaction(async (tx) => {
      const [invite] = await tx
        .select()
        .from(companyInvites)
        .where(
          and(
            eq(companyInvites.id, inviteId),
            eq(companyInvites.email, normalizedEmail),
            eq(companyInvites.status, 'pendente'),
          ),
        )
        .limit(1);

      if (!invite) {
        return { error: 'Convite inválido ou já utilizado.' };
      }

      const [company] = await tx
        .select()
        .from(companies)
        .where(eq(companies.id, invite.companyId))
        .limit(1);
      if (!company) return { error: 'Empresa não encontrada.' };

      await tx
        .update(users)
        .set({
          companyId: company.id,
          businessName: company.name,
          currency: company.currency,
          role: invite.role,
        })
        .where(eq(users.id, userId));

      await tx
        .update(companyInvites)
        .set({ status: 'aceite' })
        .where(eq(companyInvites.id, invite.id));

      return { ok: true };
    });
  } catch (error) {
    wrapDbError('acceptCompanyInvite', error);
  }
}

// ==================== PLATFORM ADMIN (PAYMENT CONFIRMATION) ====================

export async function getAdminOverview(): Promise<AdminOverview> {
  try {
    const [allCompanies, allUsers, allSubs, allPayments] = await Promise.all([
      db.select().from(companies).orderBy(desc(companies.createdAt)),
      db.select({ id: users.id, companyId: users.companyId }).from(users),
      db.select().from(subscriptions).orderBy(desc(subscriptions.createdAt), desc(subscriptions.id)),
      db
        .select(paymentListSelect)
        .from(subscriptionPayments)
        .orderBy(desc(subscriptionPayments.createdAt), desc(subscriptionPayments.id)),
    ]);

    const companyMap = new Map(allCompanies.map((c) => [c.id, c]));
    const memberCountByCompany = new Map<number, number>();
    for (const u of allUsers) {
      if (!u.companyId) continue;
      memberCountByCompany.set(u.companyId, (memberCountByCompany.get(u.companyId) ?? 0) + 1);
    }

    const latestSubByCompany = new Map<number, SubscriptionInfo>();
    for (const s of allSubs) {
      if (!latestSubByCompany.has(s.companyId)) {
        latestSubByCompany.set(s.companyId, mapSubscription(s));
      }
    }

    const payments = allPayments.map((p) =>
      mapSubscriptionPayment(p, companyMap.get(p.companyId)?.name ?? `Empresa #${p.companyId}`),
    );

    const pendingCount = payments.filter((p) => p.status === 'pendente').length;
    const confirmedRevenueAOA = payments
      .filter((p) => p.status === 'confirmado')
      .reduce((sum, p) => sum + p.amount, 0);

    const companiesList = allCompanies.map((c) => ({
      id: c.id,
      name: c.name,
      nif: c.nif,
      email: c.email,
      currency: (c.currency as CurrencyCode) || 'AOA',
      membersCount: memberCountByCompany.get(c.id) ?? 0,
      subscription: latestSubByCompany.get(c.id) ?? null,
      createdAt: c.createdAt.toISOString(),
    }));

    const activeCompaniesCount = companiesList.filter(
      (c) => c.subscription?.isCurrentlyActive,
    ).length;

    return {
      companies: companiesList,
      payments,
      pendingCount,
      activeCompaniesCount,
      confirmedRevenueAOA,
    };
  } catch (error) {
    wrapDbError('getAdminOverview', error);
  }
}

export async function adminReviewSubscriptionPayment(
  adminUserId: number,
  paymentId: number,
  action: 'confirmado' | 'rejeitado',
  rejectionReason?: string,
): Promise<SubscriptionPayment | { error: string }> {
  try {
    return await db.transaction(async (tx) => {
      const [payment] = await tx
        .select()
        .from(subscriptionPayments)
        .where(eq(subscriptionPayments.id, paymentId))
        .limit(1);

      if (!payment) return { error: 'Pagamento não encontrado.' };
      if (payment.status !== 'pendente') {
        return { error: 'Este pagamento já foi analisado anteriormente.' };
      }

      const now = new Date();
      const [updatedPayment] = await tx
        .update(subscriptionPayments)
        .set({
          status: action,
          reviewedByUserId: adminUserId,
          reviewedAt: now,
          rejectionReason: action === 'rejeitado' ? rejectionReason?.trim() || 'Pagamento não confirmado' : null,
        })
        .where(eq(subscriptionPayments.id, paymentId))
        .returning();

      if (action === 'confirmado') {
        const [sub] = await tx
          .select()
          .from(subscriptions)
          .where(eq(subscriptions.id, payment.subscriptionId))
          .limit(1);

        const baseTime =
          sub && sub.status === 'ativa' && sub.expiresAt && sub.expiresAt > now
            ? sub.expiresAt
            : now;
        const nextExpires = new Date(baseTime.getTime() + 30 * 24 * 60 * 60 * 1000);
        const startedAt = sub?.startedAt ?? now;

        if (sub) {
          await tx
            .update(subscriptions)
            .set({
              planCode: payment.planCode,
              priceAmount: payment.amount,
              status: 'ativa',
              startedAt,
              expiresAt: nextExpires,
              updatedAt: now,
            })
            .where(eq(subscriptions.id, sub.id));
        } else {
          await tx.insert(subscriptions).values({
            companyId: payment.companyId,
            planCode: payment.planCode,
            priceAmount: payment.amount,
            currency: payment.currency,
            billingCycle: 'mensal',
            status: 'ativa',
            startedAt: now,
            expiresAt: nextExpires,
          });
        }
      }

      return mapSubscriptionPayment(updatedPayment);
    });
  } catch (error) {
    wrapDbError('adminReviewSubscriptionPayment', error);
  }
}

export async function adminToggleCompanySuspension(
  companyId: number,
  action: 'suspender' | 'reativar',
): Promise<{ ok: true } | { error: string }> {
  try {
    const [sub] = await db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.companyId, companyId))
      .orderBy(desc(subscriptions.createdAt), desc(subscriptions.id))
      .limit(1);

    if (!sub) return { error: 'Assinatura não encontrada.' };

    await db
      .update(subscriptions)
      .set({
        status: action === 'suspender' ? 'suspensa' : 'ativa',
        updatedAt: new Date(),
      })
      .where(eq(subscriptions.id, sub.id));
    return { ok: true };
  } catch (error) {
    wrapDbError('adminToggleCompanySuspension', error);
  }
}

// ==================== COMPANY FULL BACKUP ====================

export async function generateCompanyBackup(companyId: number) {
  try {
    const [
      compRows,
      memberRows,
      subRows,
      payRows,
      prodRows,
      movRows,
      custRows,
      saleRows,
      finRows,
      closureRows,
      rateRows,
    ] = await Promise.all([
      db.select().from(companies).where(eq(companies.id, companyId)),
      db
        .select({
          id: users.id,
          email: users.email,
          displayName: users.displayName,
          role: users.role,
          createdAt: users.createdAt,
        })
        .from(users)
        .where(eq(users.companyId, companyId)),
      db.select().from(subscriptions).where(eq(subscriptions.companyId, companyId)),
      db
        .select(paymentListSelect)
        .from(subscriptionPayments)
        .where(eq(subscriptionPayments.companyId, companyId)),
      db.select().from(products).where(eq(products.companyId, companyId)),
      db.select().from(stockMovements).where(eq(stockMovements.companyId, companyId)),
      db.select().from(customers).where(eq(customers.companyId, companyId)),
      db.select().from(sales).where(eq(sales.companyId, companyId)),
      db.select().from(financialEntries).where(eq(financialEntries.companyId, companyId)),
      db.select().from(cashClosures).where(eq(cashClosures.companyId, companyId)),
      db.select().from(exchangeRates).where(eq(exchangeRates.companyId, companyId)),
    ]);

    const salesWithItems = await attachSaleItems(saleRows);

    return {
      schemaVersion: '1.1',
      exportedAt: new Date().toISOString(),
      company: compRows[0] ? mapCompany(compRows[0]) : null,
      members: memberRows,
      subscriptions: subRows.map(mapSubscription),
      subscriptionPayments: payRows.map((p) => mapSubscriptionPayment(p)),
      products: prodRows.map(mapProduct),
      stockMovements: movRows,
      customers: custRows,
      sales: salesWithItems,
      financialEntries: finRows.map(mapFinancialEntry),
      cashClosures: closureRows,
      exchangeRates: rateRows,
    };
  } catch (error) {
    wrapDbError('generateCompanyBackup', error);
  }
}

// ==================== PRODUCTS (COMPANY-SCOPED) ====================

export async function listProducts(companyId: number): Promise<Product[]> {
  try {
    const rows = await db
      .select()
      .from(products)
      .where(eq(products.companyId, companyId))
      .orderBy(desc(products.updatedAt));
    return rows.map(mapProduct);
  } catch (error) {
    wrapDbError('listProducts', error);
  }
}

export async function createProduct(
  companyId: number,
  userId: number,
  planCode: PlanCode,
  input: {
    sku: string;
    name: string;
    category: string;
    unit: string;
    costPrice: number;
    salePrice: number;
    stockQuantity: number;
    minStock: number;
  },
): Promise<Product | { error: string }> {
  try {
    const maxProducts = SUBSCRIPTION_PLANS[planCode].maxProducts;
    const countRow = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(products)
      .where(eq(products.companyId, companyId));
    if ((countRow[0]?.count ?? 0) >= maxProducts) {
      return {
        error: `Limite de ${maxProducts} produtos do plano ${SUBSCRIPTION_PLANS[planCode].name} atingido. Faça upgrade para o plano Profissional.`,
      };
    }

    return await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(products)
        .values({
          companyId,
          userId,
          sku: input.sku.trim().toUpperCase(),
          name: input.name.trim(),
          category: input.category.trim(),
          unit: input.unit.trim() || 'un',
          costPrice: toFixed2(input.costPrice),
          salePrice: toFixed2(input.salePrice),
          stockQuantity: Math.max(0, Math.floor(input.stockQuantity)),
          minStock: Math.max(0, Math.floor(input.minStock)),
          active: true,
        })
        .returning();

      if (created.stockQuantity > 0) {
        await tx.insert(stockMovements).values({
          companyId,
          userId,
          productId: created.id,
          type: 'entrada',
          quantityDelta: created.stockQuantity,
          previousStock: 0,
          newStock: created.stockQuantity,
          reason: 'Estoque inicial no cadastro',
          unitCost: created.costPrice,
        });
      }

      return mapProduct(created);
    });
  } catch (error) {
    wrapDbError('createProduct', error);
  }
}

export async function updateProduct(
  companyId: number,
  productId: number,
  input: {
    sku?: string;
    name?: string;
    category?: string;
    unit?: string;
    costPrice?: number;
    salePrice?: number;
    minStock?: number;
    active?: boolean;
  },
): Promise<Product | null> {
  try {
    const [updated] = await db
      .update(products)
      .set({
        ...(input.sku !== undefined ? { sku: input.sku.trim().toUpperCase() } : {}),
        ...(input.name !== undefined ? { name: input.name.trim() } : {}),
        ...(input.category !== undefined ? { category: input.category.trim() } : {}),
        ...(input.unit !== undefined ? { unit: input.unit.trim() || 'un' } : {}),
        ...(input.costPrice !== undefined ? { costPrice: toFixed2(input.costPrice) } : {}),
        ...(input.salePrice !== undefined ? { salePrice: toFixed2(input.salePrice) } : {}),
        ...(input.minStock !== undefined ? { minStock: Math.max(0, Math.floor(input.minStock)) } : {}),
        ...(input.active !== undefined ? { active: input.active } : {}),
        updatedAt: new Date(),
      })
      .where(and(eq(products.id, productId), eq(products.companyId, companyId)))
      .returning();

    return updated ? mapProduct(updated) : null;
  } catch (error) {
    wrapDbError('updateProduct', error);
  }
}

export async function deleteProduct(companyId: number, productId: number): Promise<boolean> {
  try {
    const deleted = await db
      .delete(products)
      .where(and(eq(products.id, productId), eq(products.companyId, companyId)))
      .returning({ id: products.id });
    return deleted.length > 0;
  } catch (error) {
    wrapDbError('deleteProduct', error);
  }
}

export async function adjustProductStock(
  companyId: number,
  userId: number,
  productId: number,
  input: {
    type: 'entrada' | 'saida' | 'ajuste';
    quantity: number;
    reason: string;
    unitCost?: number;
    recordExpense?: boolean;
  },
): Promise<Product | { error: string }> {
  try {
    return await db.transaction(async (tx) => {
      const [prod] = await tx
        .select()
        .from(products)
        .where(and(eq(products.id, productId), eq(products.companyId, companyId)));

      if (!prod) {
        return { error: 'Produto não encontrado.' };
      }

      const previousStock = prod.stockQuantity;
      let newStock = previousStock;
      let delta = 0;

      if (input.type === 'entrada') {
        const qty = Math.floor(Math.abs(input.quantity));
        if (qty <= 0) return { error: 'A quantidade deve ser maior que zero.' };
        newStock = previousStock + qty;
        delta = qty;
      } else if (input.type === 'saida') {
        const qty = Math.floor(Math.abs(input.quantity));
        if (qty <= 0) return { error: 'A quantidade deve ser maior que zero.' };
        if (qty > previousStock) {
          return { error: `Estoque insuficiente (disponível: ${previousStock} ${prod.unit}).` };
        }
        newStock = previousStock - qty;
        delta = -qty;
      } else {
        const target = Math.floor(Math.max(0, input.quantity));
        newStock = target;
        delta = target - previousStock;
      }

      const effectiveCost =
        input.unitCost !== undefined && input.unitCost >= 0
          ? input.unitCost
          : toNum(prod.costPrice);

      const [updated] = await tx
        .update(products)
        .set({
          stockQuantity: newStock,
          ...(input.type === 'entrada' && input.unitCost !== undefined && input.unitCost >= 0
            ? { costPrice: toFixed2(input.unitCost) }
            : {}),
          updatedAt: new Date(),
        })
        .where(and(eq(products.id, productId), eq(products.companyId, companyId)))
        .returning();

      await tx.insert(stockMovements).values({
        companyId,
        userId,
        productId,
        type: input.type,
        quantityDelta: delta,
        previousStock,
        newStock,
        reason: input.reason.trim() || `Movimentação manual (${input.type})`,
        unitCost: toFixed2(effectiveCost),
      });

      if (input.type === 'entrada' && input.recordExpense && delta > 0 && effectiveCost > 0) {
        const today = isoDateKey(new Date());
        await tx.insert(financialEntries).values({
          companyId,
          userId,
          type: 'despesa',
          category: 'Fornecedores',
          description: `Compra de estoque: ${delta} ${prod.unit} × ${prod.name}`,
          amount: toFixed2(delta * effectiveCost),
          paymentMethod: 'transferencia',
          status: 'pago',
          dueDate: today,
          paidDate: today,
        });
      }

      return mapProduct(updated);
    });
  } catch (error) {
    wrapDbError('adjustProductStock', error);
  }
}

export async function listStockMovements(
  companyId: number,
  limitCount = 80,
): Promise<StockMovement[]> {
  try {
    const rows = await db
      .select({
        id: stockMovements.id,
        productId: stockMovements.productId,
        productName: products.name,
        productSku: products.sku,
        type: stockMovements.type,
        quantityDelta: stockMovements.quantityDelta,
        previousStock: stockMovements.previousStock,
        newStock: stockMovements.newStock,
        reason: stockMovements.reason,
        unitCost: stockMovements.unitCost,
        createdAt: stockMovements.createdAt,
      })
      .from(stockMovements)
      .innerJoin(products, eq(stockMovements.productId, products.id))
      .where(eq(stockMovements.companyId, companyId))
      .orderBy(desc(stockMovements.createdAt))
      .limit(limitCount);

    return rows.map((r) => ({
      id: r.id,
      productId: r.productId,
      productName: r.productName,
      productSku: r.productSku,
      type: r.type as MovementType,
      quantityDelta: r.quantityDelta,
      previousStock: r.previousStock,
      newStock: r.newStock,
      reason: r.reason,
      unitCost: r.unitCost !== null ? toNum(r.unitCost) : null,
      createdAt: r.createdAt.toISOString(),
    }));
  } catch (error) {
    wrapDbError('listStockMovements', error);
  }
}

// ==================== CUSTOMERS (COMPANY-SCOPED) ====================

export async function listCustomers(companyId: number) {
  try {
    const rows = await db
      .select()
      .from(customers)
      .where(eq(customers.companyId, companyId))
      .orderBy(customers.name);
    return rows.map((c) => ({
      id: c.id,
      name: c.name,
      phone: c.phone,
      email: c.email,
      document: c.document,
      createdAt: c.createdAt.toISOString(),
    }));
  } catch (error) {
    wrapDbError('listCustomers', error);
  }
}

export async function createCustomer(
  companyId: number,
  userId: number,
  input: { name: string; phone?: string; email?: string; document?: string },
) {
  try {
    const [created] = await db
      .insert(customers)
      .values({
        companyId,
        userId,
        name: input.name.trim(),
        phone: input.phone?.trim() || null,
        email: input.email?.trim() || null,
        document: input.document?.trim() || null,
      })
      .returning();
    return {
      id: created.id,
      name: created.name,
      phone: created.phone,
      email: created.email,
      document: created.document,
      createdAt: created.createdAt.toISOString(),
    };
  } catch (error) {
    wrapDbError('createCustomer', error);
  }
}

export async function deleteCustomer(companyId: number, customerId: number): Promise<boolean> {
  try {
    const deleted = await db
      .delete(customers)
      .where(and(eq(customers.id, customerId), eq(customers.companyId, companyId)))
      .returning({ id: customers.id });
    return deleted.length > 0;
  } catch (error) {
    wrapDbError('deleteCustomer', error);
  }
}

// ==================== SALES (COMPANY-SCOPED, PRESERVED) ====================

async function attachSaleItems(
  saleRows: Array<typeof sales.$inferSelect>,
): Promise<Sale[]> {
  if (saleRows.length === 0) return [];
  const saleIds = saleRows.map((s) => s.id);
  const allItems = await db
    .select()
    .from(saleItems)
    .where(inArray(saleItems.saleId, saleIds));

  const itemsBySale = new Map<number, SaleItem[]>();
  for (const item of allItems) {
    const list = itemsBySale.get(item.saleId) ?? [];
    list.push({
      id: item.id,
      productId: item.productId,
      productName: item.productName,
      productSku: item.productSku,
      quantity: item.quantity,
      unitPrice: toNum(item.unitPrice),
      unitCost: toNum(item.unitCost),
      lineTotal: toNum(item.lineTotal),
    });
    itemsBySale.set(item.saleId, list);
  }

  return saleRows.map((s) => ({
    id: s.id,
    saleNumber: s.saleNumber,
    customerId: s.customerId,
    customerName: s.customerName,
    paymentMethod: s.paymentMethod as PaymentMethod,
    status: s.status as SaleStatus,
    subtotal: toNum(s.subtotal),
    discount: toNum(s.discount),
    total: toNum(s.total),
    totalCost: toNum(s.totalCost),
    notes: s.notes,
    saleDate: s.saleDate.toISOString(),
    items: itemsBySale.get(s.id) ?? [],
  }));
}

export async function listSales(companyId: number, limitCount = 200): Promise<Sale[]> {
  try {
    const rows = await db
      .select()
      .from(sales)
      .where(eq(sales.companyId, companyId))
      .orderBy(desc(sales.saleDate), desc(sales.id))
      .limit(limitCount);
    return await attachSaleItems(rows);
  } catch (error) {
    wrapDbError('listSales', error);
  }
}

export async function createSale(
  companyId: number,
  userId: number,
  input: {
    customerId?: number | null;
    customerName?: string;
    paymentMethod: PaymentMethod;
    discount: number;
    notes?: string;
    clientSaleId?: string;
    items: Array<{ productId: number; quantity: number; unitPrice?: number }>;
  },
): Promise<Sale | { error: string }> {
  try {
    return await db.transaction(async (tx) => {
      if (input.items.length === 0) {
        return { error: 'Adicione pelo menos um produto à venda.' };
      }

      // Idempotency check for offline POS replay
      const trimmedClientId = input.clientSaleId?.trim() || null;
      if (trimmedClientId) {
        const [existingSale] = await tx
          .select()
          .from(sales)
          .where(and(eq(sales.companyId, companyId), eq(sales.clientSaleId, trimmedClientId)))
          .limit(1);
        if (existingSale) {
          const [withItems] = await attachSaleItems([existingSale]);
          if (withItems) return withItems;
        }
      }

      const merged = new Map<number, { quantity: number; unitPrice?: number }>();
      for (const item of input.items) {
        const qty = Math.floor(item.quantity);
        if (qty <= 0) return { error: 'A quantidade de cada item deve ser maior que zero.' };
        const existing = merged.get(item.productId);
        if (existing) {
          existing.quantity += qty;
        } else {
          merged.set(item.productId, { quantity: qty, unitPrice: item.unitPrice });
        }
      }

      const productIds = Array.from(merged.keys());
      const dbProducts = await tx
        .select()
        .from(products)
        .where(and(eq(products.companyId, companyId), inArray(products.id, productIds)));

      const productMap = new Map(dbProducts.map((p) => [p.id, p]));

      let subtotal = 0;
      let totalCost = 0;
      const preparedItems: Array<{
        product: typeof products.$inferSelect;
        quantity: number;
        unitPrice: number;
        unitCost: number;
        lineTotal: number;
      }> = [];

      for (const [productId, reqItem] of merged.entries()) {
        const prod = productMap.get(productId);
        if (!prod) {
          return { error: 'Um dos produtos selecionados não existe mais.' };
        }
        if (prod.stockQuantity < reqItem.quantity) {
          return {
            error: `Estoque insuficiente para "${prod.name}". Disponível: ${prod.stockQuantity} ${prod.unit}.`,
          };
        }
        const unitPrice =
          reqItem.unitPrice !== undefined && reqItem.unitPrice >= 0
            ? reqItem.unitPrice
            : toNum(prod.salePrice);
        const unitCost = toNum(prod.costPrice);
        const lineTotal = unitPrice * reqItem.quantity;

        subtotal += lineTotal;
        totalCost += unitCost * reqItem.quantity;
        preparedItems.push({
          product: prod,
          quantity: reqItem.quantity,
          unitPrice,
          unitCost,
          lineTotal,
        });
      }

      const discount = Math.min(Math.max(0, input.discount || 0), subtotal);
      const total = Math.max(0, subtotal - discount);

      // Rule 5: A sale can be recorded WITHOUT a customer
      let customerId: number | null = null;
      let customerName = input.customerName?.trim() || 'Cliente Balcão';

      if (input.customerId) {
        const [cust] = await tx
          .select()
          .from(customers)
          .where(and(eq(customers.id, input.customerId), eq(customers.companyId, companyId)));
        if (cust) {
          customerId = cust.id;
          customerName = cust.name;
        }
      }

      const countResult = await tx
        .select({ count: sql<number>`count(*)::int` })
        .from(sales)
        .where(eq(sales.companyId, companyId));
      const nextSeq = (countResult[0]?.count ?? 0) + 1;
      const saleNumber = `VD-${String(nextSeq).padStart(4, '0')}`;
      const now = new Date();

      const [createdSale] = await tx
        .insert(sales)
        .values({
          companyId,
          userId,
          saleNumber,
          customerId,
          customerName,
          paymentMethod: input.paymentMethod,
          status: 'concluida',
          subtotal: toFixed2(subtotal),
          discount: toFixed2(discount),
          total: toFixed2(total),
          totalCost: toFixed2(totalCost),
          notes: input.notes?.trim() || null,
          clientSaleId: input.clientSaleId?.trim() || null,
          saleDate: now,
        })
        .returning();

      const insertedItems: SaleItem[] = [];
      for (const prep of preparedItems) {
        const [si] = await tx
          .insert(saleItems)
          .values({
            saleId: createdSale.id,
            productId: prep.product.id,
            productName: prep.product.name,
            productSku: prep.product.sku,
            quantity: prep.quantity,
            unitPrice: toFixed2(prep.unitPrice),
            unitCost: toFixed2(prep.unitCost),
            lineTotal: toFixed2(prep.lineTotal),
          })
          .returning();

        insertedItems.push({
          id: si.id,
          productId: si.productId,
          productName: si.productName,
          productSku: si.productSku,
          quantity: si.quantity,
          unitPrice: toNum(si.unitPrice),
          unitCost: toNum(si.unitCost),
          lineTotal: toNum(si.lineTotal),
        });

        const newStock = prep.product.stockQuantity - prep.quantity;
        await tx
          .update(products)
          .set({ stockQuantity: newStock, updatedAt: now })
          .where(and(eq(products.id, prep.product.id), eq(products.companyId, companyId)));

        await tx.insert(stockMovements).values({
          companyId,
          userId,
          productId: prep.product.id,
          type: 'venda',
          quantityDelta: -prep.quantity,
          previousStock: prep.product.stockQuantity,
          newStock,
          reason: `Venda ${saleNumber}`,
          unitCost: toFixed2(prep.unitCost),
        });
      }

      const todayStr = isoDateKey(now);
      await tx.insert(financialEntries).values({
        companyId,
        userId,
        saleId: createdSale.id,
        type: 'receita',
        category: 'Vendas',
        description: `Venda ${saleNumber} — ${customerName}`,
        amount: toFixed2(total),
        paymentMethod: input.paymentMethod,
        status: 'pago',
        dueDate: todayStr,
        paidDate: todayStr,
      });

      return {
        id: createdSale.id,
        saleNumber: createdSale.saleNumber,
        customerId: createdSale.customerId,
        customerName: createdSale.customerName,
        paymentMethod: createdSale.paymentMethod as PaymentMethod,
        status: createdSale.status as SaleStatus,
        subtotal: toNum(createdSale.subtotal),
        discount: toNum(createdSale.discount),
        total: toNum(createdSale.total),
        totalCost: toNum(createdSale.totalCost),
        notes: createdSale.notes,
        saleDate: createdSale.saleDate.toISOString(),
        items: insertedItems,
      };
    });
  } catch (error) {
    wrapDbError('createSale', error);
  }
}

export async function cancelSale(
  companyId: number,
  userId: number,
  saleId: number,
): Promise<Sale | { error: string }> {
  try {
    return await db.transaction(async (tx) => {
      const [existingSale] = await tx
        .select()
        .from(sales)
        .where(and(eq(sales.id, saleId), eq(sales.companyId, companyId)));

      if (!existingSale) return { error: 'Venda não encontrada.' };
      if (existingSale.status === 'cancelada') return { error: 'Esta venda já está cancelada.' };

      const [updatedSale] = await tx
        .update(sales)
        .set({ status: 'cancelada' })
        .where(and(eq(sales.id, saleId), eq(sales.companyId, companyId)))
        .returning();

      const items = await tx
        .select()
        .from(saleItems)
        .where(eq(saleItems.saleId, saleId));

      for (const item of items) {
        if (!item.productId) continue;
        const [prod] = await tx
          .select()
          .from(products)
          .where(and(eq(products.id, item.productId), eq(products.companyId, companyId)));
        if (!prod) continue;
        const newStock = prod.stockQuantity + item.quantity;
        await tx
          .update(products)
          .set({ stockQuantity: newStock, updatedAt: new Date() })
          .where(and(eq(products.id, prod.id), eq(products.companyId, companyId)));
        await tx.insert(stockMovements).values({
          companyId,
          userId,
          productId: prod.id,
          type: 'estorno',
          quantityDelta: item.quantity,
          previousStock: prod.stockQuantity,
          newStock,
          reason: `Cancelamento da venda ${existingSale.saleNumber}`,
          unitCost: item.unitCost,
        });
      }

      // Remove linked automatic revenue entry so reports stay accurate while sale record stays preserved
      await tx
        .delete(financialEntries)
        .where(and(eq(financialEntries.saleId, saleId), eq(financialEntries.companyId, companyId)));

      return {
        id: updatedSale.id,
        saleNumber: updatedSale.saleNumber,
        customerId: updatedSale.customerId,
        customerName: updatedSale.customerName,
        paymentMethod: updatedSale.paymentMethod as PaymentMethod,
        status: updatedSale.status as SaleStatus,
        subtotal: toNum(updatedSale.subtotal),
        discount: toNum(updatedSale.discount),
        total: toNum(updatedSale.total),
        totalCost: toNum(updatedSale.totalCost),
        notes: updatedSale.notes,
        saleDate: updatedSale.saleDate.toISOString(),
        items: items.map((si) => ({
          id: si.id,
          productId: si.productId,
          productName: si.productName,
          productSku: si.productSku,
          quantity: si.quantity,
          unitPrice: toNum(si.unitPrice),
          unitCost: toNum(si.unitCost),
          lineTotal: toNum(si.lineTotal),
        })),
      };
    });
  } catch (error) {
    wrapDbError('cancelSale', error);
  }
}

// ==================== FINANCIAL ENTRIES (COMPANY-SCOPED) ====================

export async function listFinancialEntries(
  companyId: number,
  limitCount = 250,
): Promise<FinancialEntry[]> {
  try {
    const rows = await db
      .select()
      .from(financialEntries)
      .where(eq(financialEntries.companyId, companyId))
      .orderBy(desc(financialEntries.dueDate), desc(financialEntries.id))
      .limit(limitCount);
    return rows.map(mapFinancialEntry);
  } catch (error) {
    wrapDbError('listFinancialEntries', error);
  }
}

export async function createFinancialEntry(
  companyId: number,
  userId: number,
  input: {
    type: FinancialType;
    category: string;
    description: string;
    amount: number;
    paymentMethod?: string | null;
    status: FinancialStatus;
    dueDate: string;
    paidDate?: string | null;
  },
): Promise<FinancialEntry> {
  try {
    const [created] = await db
      .insert(financialEntries)
      .values({
        companyId,
        userId,
        type: input.type,
        category: input.category.trim(),
        description: input.description.trim(),
        amount: toFixed2(input.amount),
        paymentMethod: input.paymentMethod ?? null,
        status: input.status,
        dueDate: input.dueDate,
        paidDate: input.status === 'pago' ? input.paidDate || input.dueDate : null,
      })
      .returning();
    return mapFinancialEntry(created);
  } catch (error) {
    wrapDbError('createFinancialEntry', error);
  }
}

export async function toggleFinancialEntryStatus(
  companyId: number,
  entryId: number,
  status: FinancialStatus,
): Promise<FinancialEntry | null> {
  try {
    const today = isoDateKey(new Date());
    const [updated] = await db
      .update(financialEntries)
      .set({
        status,
        paidDate: status === 'pago' ? today : null,
      })
      .where(and(eq(financialEntries.id, entryId), eq(financialEntries.companyId, companyId)))
      .returning();
    return updated ? mapFinancialEntry(updated) : null;
  } catch (error) {
    wrapDbError('toggleFinancialEntryStatus', error);
  }
}

export async function deleteFinancialEntry(
  companyId: number,
  entryId: number,
): Promise<boolean | { error: string }> {
  try {
    const [row] = await db
      .select()
      .from(financialEntries)
      .where(and(eq(financialEntries.id, entryId), eq(financialEntries.companyId, companyId)));
    if (!row) return false;
    if (row.saleId) {
      return {
        error:
          'Este lançamento está vinculado a uma venda. Cancele a venda na aba Vendas para estorná-lo.',
      };
    }
    await db
      .delete(financialEntries)
      .where(and(eq(financialEntries.id, entryId), eq(financialEntries.companyId, companyId)));
    return true;
  } catch (error) {
    wrapDbError('deleteFinancialEntry', error);
  }
}

// ==================== DASHBOARD & REPORTS (COMPANY-SCOPED) ====================

export async function getDashboardSummary(companyId: number): Promise<DashboardSummary> {
  try {
    const now = new Date();
    const start30 = new Date(now);
    start30.setDate(start30.getDate() - 29);
    start30.setHours(0, 0, 0, 0);

    const start60 = new Date(now);
    start60.setDate(start60.getDate() - 59);
    start60.setHours(0, 0, 0, 0);

    const start30Str = isoDateKey(start30);

    const [allProducts, recentSalesRows, sales60Rows, allEntries] = await Promise.all([
      db.select().from(products).where(eq(products.companyId, companyId)),
      db
        .select()
        .from(sales)
        .where(eq(sales.companyId, companyId))
        .orderBy(desc(sales.saleDate), desc(sales.id))
        .limit(8),
      db
        .select()
        .from(sales)
        .where(and(eq(sales.companyId, companyId), gte(sales.saleDate, start60))),
      db.select().from(financialEntries).where(eq(financialEntries.companyId, companyId)),
    ]);

    const mappedProducts = allProducts.map(mapProduct);
    const lowStockProducts = mappedProducts
      .filter((p) => p.active && p.stockQuantity <= p.minStock)
      .sort((a, b) => a.stockQuantity - b.stockQuantity);
    const outOfStockCount = mappedProducts.filter((p) => p.active && p.stockQuantity === 0).length;
    const inventoryValueCost = mappedProducts.reduce(
      (sum, p) => sum + p.stockQuantity * p.costPrice,
      0,
    );
    const inventoryValueRetail = mappedProducts.reduce(
      (sum, p) => sum + p.stockQuantity * p.salePrice,
      0,
    );

    const currentSales = sales60Rows.filter(
      (s) => s.status === 'concluida' && s.saleDate >= start30,
    );
    const previousSales = sales60Rows.filter(
      (s) => s.status === 'concluida' && s.saleDate < start30,
    );

    const salesRevenue = currentSales.reduce((sum, s) => sum + toNum(s.total), 0);
    const salesCost = currentSales.reduce((sum, s) => sum + toNum(s.totalCost), 0);
    const previousRevenue = previousSales.reduce((sum, s) => sum + toNum(s.total), 0);

    const paidExpenses30 = allEntries
      .filter((e) => e.type === 'despesa' && e.status === 'pago' && e.dueDate >= start30Str)
      .reduce((sum, e) => sum + toNum(e.amount), 0);

    const extraRevenues30 = allEntries
      .filter(
        (e) =>
          e.type === 'receita' &&
          !e.saleId &&
          e.status === 'pago' &&
          e.dueDate >= start30Str,
      )
      .reduce((sum, e) => sum + toNum(e.amount), 0);

    const pendingPayables = allEntries
      .filter((e) => e.type === 'despesa' && e.status === 'pendente')
      .reduce((sum, e) => sum + toNum(e.amount), 0);

    const pendingReceivables = allEntries
      .filter((e) => e.type === 'receita' && e.status === 'pendente')
      .reduce((sum, e) => sum + toNum(e.amount), 0);

    const totalRevenue = salesRevenue + extraRevenues30;
    const grossProfit = salesRevenue - salesCost;
    const netProfit = grossProfit + extraRevenues30 - paidExpenses30;
    const netMarginPct = totalRevenue > 0 ? (netProfit / totalRevenue) * 100 : 0;
    const salesCount = currentSales.length;
    const averageTicket = salesCount > 0 ? salesRevenue / salesCount : 0;

    const dayMap = new Map<string, { receita: number; despesa: number; cmv: number }>();
    for (let i = 29; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      dayMap.set(isoDateKey(d), { receita: 0, despesa: 0, cmv: 0 });
    }

    for (const s of currentSales) {
      const key = isoDateKey(s.saleDate);
      const bucket = dayMap.get(key);
      if (bucket) {
        bucket.receita += toNum(s.total);
        bucket.cmv += toNum(s.totalCost);
      }
    }

    for (const e of allEntries) {
      if (e.status !== 'pago' || e.dueDate < start30Str) continue;
      const bucket = dayMap.get(e.dueDate);
      if (!bucket) continue;
      if (e.type === 'despesa') bucket.despesa += toNum(e.amount);
      else if (!e.saleId) bucket.receita += toNum(e.amount);
    }

    const cashflowSeries = Array.from(dayMap.entries()).map(([date, vals]) => ({
      date,
      label: shortDateLabel(date),
      receita: Number(vals.receita.toFixed(2)),
      despesa: Number(vals.despesa.toFixed(2)),
      lucro: Number((vals.receita - vals.cmv - vals.despesa).toFixed(2)),
    }));

    const recentSales = await attachSaleItems(recentSalesRows);

    return {
      totalRevenue,
      previousRevenue,
      totalExpenses: paidExpenses30,
      grossProfit,
      netProfit,
      netMarginPct,
      salesCount,
      averageTicket,
      inventoryValueCost,
      inventoryValueRetail,
      totalProducts: mappedProducts.filter((p) => p.active).length,
      lowStockProducts: lowStockProducts.slice(0, 6),
      outOfStockCount,
      pendingPayables,
      pendingReceivables,
      cashflowSeries,
      recentSales,
    };
  } catch (error) {
    wrapDbError('getDashboardSummary', error);
  }
}

export async function getReportData(companyId: number, periodDays: number): Promise<ReportData> {
  try {
    const safeDays = Math.min(Math.max(7, Math.floor(periodDays || 30)), 365);
    const now = new Date();
    const start = new Date(now);
    start.setDate(start.getDate() - (safeDays - 1));
    start.setHours(0, 0, 0, 0);
    const startStr = isoDateKey(start);

    const [periodSalesRows, periodEntries, allProducts] = await Promise.all([
      db
        .select()
        .from(sales)
        .where(and(eq(sales.companyId, companyId), gte(sales.saleDate, start))),
      db
        .select()
        .from(financialEntries)
        .where(and(eq(financialEntries.companyId, companyId), gte(financialEntries.dueDate, startStr))),
      db.select().from(products).where(eq(products.companyId, companyId)),
    ]);

    const productCategoryById = new Map<number, string>(
      allProducts.map((p) => [p.id, p.category]),
    );

    const completedSales = periodSalesRows.filter((s) => s.status === 'concluida');
    const cancelledCount = periodSalesRows.filter((s) => s.status === 'cancelada').length;

    const grossRevenue = completedSales.reduce((sum, s) => sum + toNum(s.subtotal), 0);
    const discounts = completedSales.reduce((sum, s) => sum + toNum(s.discount), 0);
    const netRevenue = completedSales.reduce((sum, s) => sum + toNum(s.total), 0);
    const costOfGoodsSold = completedSales.reduce((sum, s) => sum + toNum(s.totalCost), 0);
    const grossProfit = netRevenue - costOfGoodsSold;

    const operatingExpenses = periodEntries
      .filter((e) => e.type === 'despesa' && e.status === 'pago')
      .reduce((sum, e) => sum + toNum(e.amount), 0);

    const extraRevenues = periodEntries
      .filter((e) => e.type === 'receita' && !e.saleId && e.status === 'pago')
      .reduce((sum, e) => sum + toNum(e.amount), 0);

    const netProfit = grossProfit + extraRevenues - operatingExpenses;
    const totalInflow = netRevenue + extraRevenues;
    const grossMarginPct = netRevenue > 0 ? (grossProfit / netRevenue) * 100 : 0;
    const netMarginPct = totalInflow > 0 ? (netProfit / totalInflow) * 100 : 0;
    const salesCount = completedSales.length;
    const averageTicket = salesCount > 0 ? netRevenue / salesCount : 0;

    const completedIds = completedSales.map((s) => s.id);
    const items =
      completedIds.length > 0
        ? await db.select().from(saleItems).where(inArray(saleItems.saleId, completedIds))
        : [];

    const productStats = new Map<
      string,
      { productName: string; productSku: string; quantitySold: number; revenue: number; cost: number }
    >();
    const categoryStats = new Map<string, { revenue: number; quantity: number }>();

    for (const item of items) {
      const key = `${item.productSku}::${item.productName}`;
      const existing = productStats.get(key) ?? {
        productName: item.productName,
        productSku: item.productSku,
        quantitySold: 0,
        revenue: 0,
        cost: 0,
      };
      const lineRev = toNum(item.lineTotal);
      const lineCost = toNum(item.unitCost) * item.quantity;
      existing.quantitySold += item.quantity;
      existing.revenue += lineRev;
      existing.cost += lineCost;
      productStats.set(key, existing);

      const cat = (item.productId && productCategoryById.get(item.productId)) || 'Outros';
      const catEntry = categoryStats.get(cat) ?? { revenue: 0, quantity: 0 };
      catEntry.revenue += lineRev;
      catEntry.quantity += item.quantity;
      categoryStats.set(cat, catEntry);
    }

    const topProducts = Array.from(productStats.values())
      .map((p) => ({
        ...p,
        profit: Number((p.revenue - p.cost).toFixed(2)),
        revenue: Number(p.revenue.toFixed(2)),
        cost: Number(p.cost.toFixed(2)),
      }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 12);

    const byProductCategory = Array.from(categoryStats.entries())
      .map(([category, vals]) => ({
        category,
        revenue: Number(vals.revenue.toFixed(2)),
        quantity: vals.quantity,
      }))
      .sort((a, b) => b.revenue - a.revenue);

    const payMap = new Map<PaymentMethod, { count: number; total: number }>();
    for (const s of completedSales) {
      const m = s.paymentMethod as PaymentMethod;
      const cur = payMap.get(m) ?? { count: 0, total: 0 };
      cur.count += 1;
      cur.total += toNum(s.total);
      payMap.set(m, cur);
    }
    const byPaymentMethod = Array.from(payMap.entries())
      .map(([method, vals]) => ({
        method,
        label: PAYMENT_METHOD_SHORT[method] ?? method,
        count: vals.count,
        total: Number(vals.total.toFixed(2)),
      }))
      .sort((a, b) => b.total - a.total);

    const expMap = new Map<string, number>();
    for (const e of periodEntries) {
      if (e.type !== 'despesa' || e.status !== 'pago') continue;
      expMap.set(e.category, (expMap.get(e.category) ?? 0) + toNum(e.amount));
    }
    const byExpenseCategory = Array.from(expMap.entries())
      .map(([category, total]) => ({ category, total: Number(total.toFixed(2)) }))
      .sort((a, b) => b.total - a.total);

    const seriesMap = new Map<string, { receita: number; cmv: number; despesas: number }>();
    if (safeDays <= 90) {
      for (let i = safeDays - 1; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(d.getDate() - i);
        seriesMap.set(isoDateKey(d), { receita: 0, cmv: 0, despesas: 0 });
      }
      for (const s of completedSales) {
        const key = isoDateKey(s.saleDate);
        const b = seriesMap.get(key);
        if (b) {
          b.receita += toNum(s.total);
          b.cmv += toNum(s.totalCost);
        }
      }
      for (const e of periodEntries) {
        if (e.status !== 'pago') continue;
        const b = seriesMap.get(e.dueDate);
        if (!b) continue;
        if (e.type === 'despesa') b.despesas += toNum(e.amount);
        else if (!e.saleId) b.receita += toNum(e.amount);
      }
    } else {
      for (const s of completedSales) {
        const key = isoDateKey(s.saleDate).slice(0, 7);
        const b = seriesMap.get(key) ?? { receita: 0, cmv: 0, despesas: 0 };
        b.receita += toNum(s.total);
        b.cmv += toNum(s.totalCost);
        seriesMap.set(key, b);
      }
      for (const e of periodEntries) {
        if (e.status !== 'pago') continue;
        const key = e.dueDate.slice(0, 7);
        const b = seriesMap.get(key) ?? { receita: 0, cmv: 0, despesas: 0 };
        if (e.type === 'despesa') b.despesas += toNum(e.amount);
        else if (!e.saleId) b.receita += toNum(e.amount);
        seriesMap.set(key, b);
      }
    }

    const seriesByDay = Array.from(seriesMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, vals]) => ({
        date,
        label: date.length === 7 ? `${date.slice(5, 7)}/${date.slice(0, 4)}` : shortDateLabel(date),
        receita: Number(vals.receita.toFixed(2)),
        cmv: Number(vals.cmv.toFixed(2)),
        despesas: Number(vals.despesas.toFixed(2)),
        lucro: Number((vals.receita - vals.cmv - vals.despesas).toFixed(2)),
      }));

    return {
      periodDays: safeDays,
      grossRevenue,
      discounts,
      netRevenue,
      costOfGoodsSold,
      grossProfit,
      operatingExpenses,
      extraRevenues,
      netProfit,
      grossMarginPct,
      netMarginPct,
      salesCount,
      cancelledCount,
      averageTicket,
      seriesByDay,
      topProducts,
      byPaymentMethod,
      byExpenseCategory,
      byProductCategory,
    };
  } catch (error) {
    wrapDbError('getReportData', error);
  }
}

// ==================== BLIND CASH CLOSURES (FECHO DE CAIXA CEGO) ====================

function mapCashClosure(
  row: typeof cashClosures.$inferSelect,
  revealExpected: boolean,
): CashClosure {
  return {
    id: row.id,
    companyId: row.companyId,
    closedByName: row.closedByName,
    shiftLabel: row.shiftLabel,
    openingFloat: toNum(row.openingFloat),
    countedCash: toNum(row.countedCash),
    countedMulticaixa: toNum(row.countedMulticaixa),
    countedTransfer: toNum(row.countedTransfer),
    countedCard: toNum(row.countedCard),
    expectedCash: revealExpected ? toNum(row.expectedCash) : null,
    expectedMulticaixa: revealExpected ? toNum(row.expectedMulticaixa) : null,
    expectedTransfer: revealExpected ? toNum(row.expectedTransfer) : null,
    expectedCard: revealExpected ? toNum(row.expectedCard) : null,
    totalCounted: toNum(row.totalCounted),
    totalExpected: revealExpected ? toNum(row.totalExpected) : null,
    difference: revealExpected ? toNum(row.difference) : null,
    salesCount: row.salesCount,
    periodStart: row.periodStart.toISOString(),
    periodEnd: row.periodEnd.toISOString(),
    notes: row.notes,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function listCashClosures(
  companyId: number,
  userRole: CompanyRole,
): Promise<{ closures: CashClosure[]; currentShiftStart: string | null }> {
  try {
    const rows = await db
      .select()
      .from(cashClosures)
      .where(eq(cashClosures.companyId, companyId))
      .orderBy(desc(cashClosures.periodEnd), desc(cashClosures.id))
      .limit(100);

    const revealExpected = userRole === 'owner' || userRole === 'manager';
    const currentShiftStart = rows[0] ? rows[0].periodEnd.toISOString() : null;

    return {
      closures: rows.map((r) => mapCashClosure(r, revealExpected)),
      currentShiftStart,
    };
  } catch (error) {
    wrapDbError('listCashClosures', error);
  }
}

export async function createCashClosure(
  companyId: number,
  userId: number,
  closedByName: string,
  input: {
    shiftLabel: string;
    openingFloat: number;
    countedCash: number;
    countedMulticaixa: number;
    countedTransfer: number;
    countedCard: number;
    notes?: string;
  },
): Promise<CashClosure> {
  try {
    return await db.transaction(async (tx) => {
      const [lastClosure] = await tx
        .select()
        .from(cashClosures)
        .where(eq(cashClosures.companyId, companyId))
        .orderBy(desc(cashClosures.periodEnd), desc(cashClosures.id))
        .limit(1);

      const now = new Date();
      const periodStart = lastClosure ? lastClosure.periodEnd : new Date(0);

      const shiftSales = await tx
        .select({
          paymentMethod: sales.paymentMethod,
          total: sales.total,
          saleDate: sales.saleDate,
        })
        .from(sales)
        .where(
          and(
            eq(sales.companyId, companyId),
            eq(sales.status, 'concluida'),
            gt(sales.saleDate, periodStart),
          ),
        );

      let expectedCashSales = 0;
      let expectedMulticaixa = 0;
      let expectedTransfer = 0;
      let expectedCard = 0;

      for (const s of shiftSales) {
        const amt = toNum(s.total);
        switch (s.paymentMethod) {
          case 'dinheiro':
            expectedCashSales += amt;
            break;
          case 'multicaixa':
            expectedMulticaixa += amt;
            break;
          case 'transferencia':
          case 'pix':
            expectedTransfer += amt;
            break;
          case 'cartao_credito':
          case 'cartao_debito':
            expectedCard += amt;
            break;
          default:
            expectedCashSales += amt;
        }
      }

      const openingFloat = Math.max(0, input.openingFloat || 0);
      const expectedCash = openingFloat + expectedCashSales;
      const countedCash = Math.max(0, input.countedCash || 0);
      const countedMulticaixa = Math.max(0, input.countedMulticaixa || 0);
      const countedTransfer = Math.max(0, input.countedTransfer || 0);
      const countedCard = Math.max(0, input.countedCard || 0);

      const totalExpected = expectedCash + expectedMulticaixa + expectedTransfer + expectedCard;
      const totalCounted = countedCash + countedMulticaixa + countedTransfer + countedCard;
      const difference = totalCounted - totalExpected;

      const resolvedStart = lastClosure
        ? lastClosure.periodEnd
        : shiftSales.length > 0
        ? new Date(Math.min(...shiftSales.map((s) => s.saleDate.getTime())))
        : now;

      const [created] = await tx
        .insert(cashClosures)
        .values({
          companyId,
          closedByUserId: userId,
          closedByName: closedByName.trim() || 'Operador',
          shiftLabel: input.shiftLabel.trim() || 'Turno',
          openingFloat: toFixed2(openingFloat),
          countedCash: toFixed2(countedCash),
          countedMulticaixa: toFixed2(countedMulticaixa),
          countedTransfer: toFixed2(countedTransfer),
          countedCard: toFixed2(countedCard),
          expectedCash: toFixed2(expectedCash),
          expectedMulticaixa: toFixed2(expectedMulticaixa),
          expectedTransfer: toFixed2(expectedTransfer),
          expectedCard: toFixed2(expectedCard),
          totalCounted: toFixed2(totalCounted),
          totalExpected: toFixed2(totalExpected),
          difference: toFixed2(difference),
          salesCount: shiftSales.length,
          periodStart: resolvedStart,
          periodEnd: now,
          notes: input.notes?.trim() || null,
        })
        .returning();

      return mapCashClosure(created, true);
    });
  } catch (error) {
    wrapDbError('createCashClosure', error);
  }
}

// ==================== DAILY EXCHANGE RATES (AOA ↔ USD / EUR) ====================

function mapExchangeRate(row: typeof exchangeRates.$inferSelect): ExchangeRate {
  return {
    id: row.id,
    usdToAoa: toNum(row.usdToAoa),
    eurToAoa: toNum(row.eurToAoa),
    rateDate: row.rateDate,
    notes: row.notes,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function getExchangeRates(companyId: number): Promise<{
  latest: ExchangeRate | null;
  history: ExchangeRate[];
}> {
  try {
    const rows = await db
      .select()
      .from(exchangeRates)
      .where(eq(exchangeRates.companyId, companyId))
      .orderBy(desc(exchangeRates.createdAt), desc(exchangeRates.id))
      .limit(30);
    const mapped = rows.map(mapExchangeRate);
    return {
      latest: mapped[0] ?? null,
      history: mapped,
    };
  } catch (error) {
    wrapDbError('getExchangeRates', error);
  }
}

export async function createExchangeRate(
  companyId: number,
  userId: number,
  input: {
    usdToAoa: number;
    eurToAoa: number;
    rateDate?: string;
    notes?: string;
  },
): Promise<ExchangeRate> {
  try {
    const [created] = await db
      .insert(exchangeRates)
      .values({
        companyId,
        updatedByUserId: userId,
        usdToAoa: input.usdToAoa.toFixed(4),
        eurToAoa: input.eurToAoa.toFixed(4),
        rateDate: input.rateDate || isoDateKey(new Date()),
        notes: input.notes?.trim() || null,
      })
      .returning();
    return mapExchangeRate(created);
  } catch (error) {
    wrapDbError('createExchangeRate', error);
  }
}

// ==================== STOCK RUPTURE FORECAST (PRO PLAN) ====================

export async function getInventoryForecast(companyId: number): Promise<{
  windowDays: number;
  items: StockForecastItem[];
}> {
  try {
    const windowDays = 30;
    const since = new Date();
    since.setDate(since.getDate() - windowDays);

    const [activeProducts, soldRows] = await Promise.all([
      db
        .select()
        .from(products)
        .where(and(eq(products.companyId, companyId), eq(products.active, true)))
        .orderBy(products.name),
      db
        .select({
          productId: saleItems.productId,
          qty: sql<number>`COALESCE(SUM(${saleItems.quantity}), 0)::int`,
        })
        .from(saleItems)
        .innerJoin(sales, eq(saleItems.saleId, sales.id))
        .where(
          and(
            eq(sales.companyId, companyId),
            eq(sales.status, 'concluida'),
            gte(sales.saleDate, since),
          ),
        )
        .groupBy(saleItems.productId),
    ]);

    const soldMap = new Map<number, number>();
    for (const r of soldRows) {
      if (r.productId !== null) {
        soldMap.set(r.productId, toNum(r.qty));
      }
    }

    const items: StockForecastItem[] = activeProducts.map((p) => {
      const soldLast30Days = soldMap.get(p.id) ?? 0;
      const avgDailySales = soldLast30Days / windowDays;
      const costPrice = toNum(p.costPrice);
      const salePrice = toNum(p.salePrice);

      let daysOfCover: number | null = null;
      if (p.stockQuantity <= 0) {
        daysOfCover = 0;
      } else if (avgDailySales > 0) {
        daysOfCover = Math.floor(p.stockQuantity / avgDailySales);
      }

      let riskLevel: StockRiskLevel = 'sem_giro';
      if (p.stockQuantity <= 0) {
        riskLevel = 'esgotado';
      } else if (daysOfCover !== null && daysOfCover <= 7) {
        riskLevel = 'critico';
      } else if (daysOfCover !== null && daysOfCover <= 15) {
        riskLevel = 'atencao';
      } else if (p.stockQuantity <= p.minStock) {
        riskLevel = 'atencao';
      } else if (daysOfCover !== null) {
        riskLevel = 'saudavel';
      }

      const target30Days = Math.ceil(avgDailySales * 30);
      const targetStock = Math.max(target30Days, p.minStock);
      const suggestedRestockQty = Math.max(0, targetStock - p.stockQuantity);
      const estimatedRestockCost = suggestedRestockQty * costPrice;

      return {
        productId: p.id,
        sku: p.sku,
        name: p.name,
        category: p.category,
        unit: p.unit,
        stockQuantity: p.stockQuantity,
        minStock: p.minStock,
        costPrice,
        salePrice,
        soldLast30Days,
        avgDailySales,
        daysOfCover,
        riskLevel,
        suggestedRestockQty,
        estimatedRestockCost,
      };
    });

    const riskOrder: Record<StockRiskLevel, number> = {
      esgotado: 0,
      critico: 1,
      atencao: 2,
      saudavel: 3,
      sem_giro: 4,
    };

    items.sort((a, b) => {
      const diff = riskOrder[a.riskLevel] - riskOrder[b.riskLevel];
      if (diff !== 0) return diff;
      const dA = a.daysOfCover ?? 999999;
      const dB = b.daysOfCover ?? 999999;
      return dA - dB;
    });

    return { windowDays, items };
  } catch (error) {
    wrapDbError('getInventoryForecast', error);
  }
}
