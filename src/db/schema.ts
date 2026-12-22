import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const companies = pgTable('companies', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  nif: text('nif'),
  phone: text('phone'),
  email: text('email'),
  currency: text('currency').notNull().default('AOA'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  businessName: text('business_name').notNull().default('Minha Empresa'),
  currency: text('currency').notNull().default('AOA'),
  companyId: integer('company_id').references(() => companies.id, {
    onDelete: 'set null',
  }),
  role: text('role').notNull().default('owner'), // 'owner' | 'manager' | 'seller'
  isPlatformAdmin: boolean('is_platform_admin').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const companyInvites = pgTable('company_invites', {
  id: serial('id').primaryKey(),
  companyId: integer('company_id')
    .references(() => companies.id, { onDelete: 'cascade' })
    .notNull(),
  email: text('email').notNull(),
  role: text('role').notNull().default('seller'), // 'manager' | 'seller'
  status: text('status').notNull().default('pendente'), // 'pendente' | 'aceite' | 'revogado'
  invitedByUserId: integer('invited_by_user_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const subscriptions = pgTable('subscriptions', {
  id: serial('id').primaryKey(),
  companyId: integer('company_id')
    .references(() => companies.id, { onDelete: 'cascade' })
    .notNull(),
  planCode: text('plan_code').notNull(), // 'basico' | 'profissional'
  status: text('status').notNull().default('pendente'), // 'pendente' | 'ativa' | 'expirada' | 'suspensa'
  priceAmount: numeric('price_amount', { precision: 12, scale: 2 }).notNull(),
  currency: text('currency').notNull().default('AOA'),
  billingCycle: text('billing_cycle').notNull().default('mensal'),
  startedAt: timestamp('started_at'),
  expiresAt: timestamp('expires_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const subscriptionPayments = pgTable('subscription_payments', {
  id: serial('id').primaryKey(),
  companyId: integer('company_id')
    .references(() => companies.id, { onDelete: 'cascade' })
    .notNull(),
  subscriptionId: integer('subscription_id')
    .references(() => subscriptions.id, { onDelete: 'restrict' })
    .notNull(),
  submittedByUserId: integer('submitted_by_user_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  planCode: text('plan_code').notNull(), // 'basico' | 'profissional'
  amount: numeric('amount', { precision: 12, scale: 2 }).notNull(),
  currency: text('currency').notNull().default('AOA'),
  paymentMethod: text('payment_method').notNull(), // 'multicaixa' | 'transferencia'
  referenceCode: text('reference_code').notNull(),
  payerName: text('payer_name').notNull(),
  notes: text('notes'),
  status: text('status').notNull().default('pendente'), // 'pendente' | 'confirmado' | 'rejeitado'
  reviewedByUserId: integer('reviewed_by_user_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  reviewedAt: timestamp('reviewed_at'),
  rejectionReason: text('rejection_reason'),
  receiptName: text('receipt_name'),
  receiptMime: text('receipt_mime'),
  receiptData: text('receipt_data'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const products = pgTable('products', {
  id: serial('id').primaryKey(),
  companyId: integer('company_id').references(() => companies.id, {
    onDelete: 'cascade',
  }),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  sku: text('sku').notNull(),
  name: text('name').notNull(),
  category: text('category').notNull(),
  unit: text('unit').notNull().default('un'),
  costPrice: numeric('cost_price', { precision: 12, scale: 2 }).notNull(),
  salePrice: numeric('sale_price', { precision: 12, scale: 2 }).notNull(),
  stockQuantity: integer('stock_quantity').notNull().default(0),
  minStock: integer('min_stock').notNull().default(5),
  active: boolean('active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const stockMovements = pgTable('stock_movements', {
  id: serial('id').primaryKey(),
  companyId: integer('company_id').references(() => companies.id, {
    onDelete: 'cascade',
  }),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  productId: integer('product_id')
    .references(() => products.id, { onDelete: 'cascade' })
    .notNull(),
  type: text('type').notNull(), // 'entrada' | 'saida' | 'ajuste' | 'venda' | 'estorno'
  quantityDelta: integer('quantity_delta').notNull(),
  previousStock: integer('previous_stock').notNull(),
  newStock: integer('new_stock').notNull(),
  reason: text('reason').notNull(),
  unitCost: numeric('unit_cost', { precision: 12, scale: 2 }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const customers = pgTable('customers', {
  id: serial('id').primaryKey(),
  companyId: integer('company_id').references(() => companies.id, {
    onDelete: 'cascade',
  }),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  phone: text('phone'),
  email: text('email'),
  document: text('document'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const sales = pgTable('sales', {
  id: serial('id').primaryKey(),
  companyId: integer('company_id').references(() => companies.id, {
    onDelete: 'cascade',
  }),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  saleNumber: text('sale_number').notNull(),
  customerId: integer('customer_id').references(() => customers.id, {
    onDelete: 'set null',
  }),
  customerName: text('customer_name').notNull().default('Cliente Balcão'),
  paymentMethod: text('payment_method').notNull(), // 'pix' | 'multicaixa' | 'cartao_credito' | 'cartao_debito' | 'dinheiro' | 'transferencia'
  status: text('status').notNull().default('concluida'), // 'concluida' | 'cancelada'
  subtotal: numeric('subtotal', { precision: 12, scale: 2 }).notNull(),
  discount: numeric('discount', { precision: 12, scale: 2 }).notNull().default('0.00'),
  total: numeric('total', { precision: 12, scale: 2 }).notNull(),
  totalCost: numeric('total_cost', { precision: 12, scale: 2 }).notNull().default('0.00'),
  notes: text('notes'),
  clientSaleId: text('client_sale_id'),
  saleDate: timestamp('sale_date').defaultNow().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const saleItems = pgTable('sale_items', {
  id: serial('id').primaryKey(),
  saleId: integer('sale_id')
    .references(() => sales.id, { onDelete: 'cascade' })
    .notNull(),
  productId: integer('product_id').references(() => products.id, {
    onDelete: 'set null',
  }),
  productName: text('product_name').notNull(),
  productSku: text('product_sku').notNull(),
  quantity: integer('quantity').notNull(),
  unitPrice: numeric('unit_price', { precision: 12, scale: 2 }).notNull(),
  unitCost: numeric('unit_cost', { precision: 12, scale: 2 }).notNull(),
  lineTotal: numeric('line_total', { precision: 12, scale: 2 }).notNull(),
});

export const financialEntries = pgTable('financial_entries', {
  id: serial('id').primaryKey(),
  companyId: integer('company_id').references(() => companies.id, {
    onDelete: 'cascade',
  }),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  saleId: integer('sale_id').references(() => sales.id, {
    onDelete: 'set null',
  }),
  type: text('type').notNull(), // 'receita' | 'despesa'
  category: text('category').notNull(),
  description: text('description').notNull(),
  amount: numeric('amount', { precision: 12, scale: 2 }).notNull(),
  paymentMethod: text('payment_method'),
  status: text('status').notNull().default('pago'), // 'pago' | 'pendente'
  dueDate: text('due_date').notNull(), // YYYY-MM-DD
  paidDate: text('paid_date'), // YYYY-MM-DD
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const cashClosures = pgTable('cash_closures', {
  id: serial('id').primaryKey(),
  companyId: integer('company_id')
    .references(() => companies.id, { onDelete: 'cascade' })
    .notNull(),
  closedByUserId: integer('closed_by_user_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  closedByName: text('closed_by_name').notNull(),
  shiftLabel: text('shift_label').notNull(),
  openingFloat: numeric('opening_float', { precision: 12, scale: 2 }).notNull().default('0.00'),
  countedCash: numeric('counted_cash', { precision: 12, scale: 2 }).notNull().default('0.00'),
  countedMulticaixa: numeric('counted_multicaixa', { precision: 12, scale: 2 }).notNull().default('0.00'),
  countedTransfer: numeric('counted_transfer', { precision: 12, scale: 2 }).notNull().default('0.00'),
  countedCard: numeric('counted_card', { precision: 12, scale: 2 }).notNull().default('0.00'),
  expectedCash: numeric('expected_cash', { precision: 12, scale: 2 }).notNull().default('0.00'),
  expectedMulticaixa: numeric('expected_multicaixa', { precision: 12, scale: 2 }).notNull().default('0.00'),
  expectedTransfer: numeric('expected_transfer', { precision: 12, scale: 2 }).notNull().default('0.00'),
  expectedCard: numeric('expected_card', { precision: 12, scale: 2 }).notNull().default('0.00'),
  totalCounted: numeric('total_counted', { precision: 12, scale: 2 }).notNull().default('0.00'),
  totalExpected: numeric('total_expected', { precision: 12, scale: 2 }).notNull().default('0.00'),
  difference: numeric('difference', { precision: 12, scale: 2 }).notNull().default('0.00'),
  salesCount: integer('sales_count').notNull().default(0),
  periodStart: timestamp('period_start').notNull(),
  periodEnd: timestamp('period_end').defaultNow().notNull(),
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const exchangeRates = pgTable('exchange_rates', {
  id: serial('id').primaryKey(),
  companyId: integer('company_id')
    .references(() => companies.id, { onDelete: 'cascade' })
    .notNull(),
  updatedByUserId: integer('updated_by_user_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  usdToAoa: numeric('usd_to_aoa', { precision: 12, scale: 4 }).notNull(),
  eurToAoa: numeric('eur_to_aoa', { precision: 12, scale: 4 }).notNull(),
  rateDate: text('rate_date').notNull(), // YYYY-MM-DD
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const companiesRelations = relations(companies, ({ many }) => ({
  members: many(users),
  invites: many(companyInvites),
  subscriptions: many(subscriptions),
  subscriptionPayments: many(subscriptionPayments),
  products: many(products),
  customers: many(customers),
  sales: many(sales),
  financialEntries: many(financialEntries),
}));

export const usersRelations = relations(users, ({ one, many }) => ({
  company: one(companies, {
    fields: [users.companyId],
    references: [companies.id],
  }),
  products: many(products),
  stockMovements: many(stockMovements),
  customers: many(customers),
  sales: many(sales),
  financialEntries: many(financialEntries),
}));

export const subscriptionsRelations = relations(subscriptions, ({ one, many }) => ({
  company: one(companies, {
    fields: [subscriptions.companyId],
    references: [companies.id],
  }),
  payments: many(subscriptionPayments),
}));

export const subscriptionPaymentsRelations = relations(subscriptionPayments, ({ one }) => ({
  company: one(companies, {
    fields: [subscriptionPayments.companyId],
    references: [companies.id],
  }),
  subscription: one(subscriptions, {
    fields: [subscriptionPayments.subscriptionId],
    references: [subscriptions.id],
  }),
}));

export const productsRelations = relations(products, ({ one, many }) => ({
  company: one(companies, {
    fields: [products.companyId],
    references: [companies.id],
  }),
  owner: one(users, {
    fields: [products.userId],
    references: [users.id],
  }),
  movements: many(stockMovements),
}));

export const stockMovementsRelations = relations(stockMovements, ({ one }) => ({
  product: one(products, {
    fields: [stockMovements.productId],
    references: [products.id],
  }),
}));

export const customersRelations = relations(customers, ({ one, many }) => ({
  company: one(companies, {
    fields: [customers.companyId],
    references: [companies.id],
  }),
  sales: many(sales),
}));

export const salesRelations = relations(sales, ({ one, many }) => ({
  company: one(companies, {
    fields: [sales.companyId],
    references: [companies.id],
  }),
  customer: one(customers, {
    fields: [sales.customerId],
    references: [customers.id],
  }),
  items: many(saleItems),
  financialEntries: many(financialEntries),
}));

export const saleItemsRelations = relations(saleItems, ({ one }) => ({
  sale: one(sales, {
    fields: [saleItems.saleId],
    references: [sales.id],
  }),
  product: one(products, {
    fields: [saleItems.productId],
    references: [products.id],
  }),
}));

export const financialEntriesRelations = relations(financialEntries, ({ one }) => ({
  company: one(companies, {
    fields: [financialEntries.companyId],
    references: [companies.id],
  }),
  sale: one(sales, {
    fields: [financialEntries.saleId],
    references: [sales.id],
  }),
}));
