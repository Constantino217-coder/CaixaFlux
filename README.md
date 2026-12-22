# CaixaFlux

Sistema **SaaS multi-empresa** de gestão de vendas (PDV), controle de estoque, fluxo de caixa e relatórios financeiros, com suporte a **Kwanza (AOA)**, **Real (BRL)**, **Euro (EUR)** e **Dólar (USD)**, e controle de assinaturas mensais com ativação mediante confirmação administrativa.

---

## Principais Funcionalidades

### Multi-empresa e Controle de Acesso
- **Isolamento total de dados:** cada empresa acede exclusivamente aos seus próprios produtos, clientes, vendas, movimentações de estoque, lançamentos financeiros e pagamentos.
- **Equipa com vários utilizadores:** convite por e-mail com perfis de **Proprietário**, **Gestor** e **Vendedor**, respeitando o limite de utilizadores do plano.
- **Autenticação segura:** início de sessão via Firebase Authentication com validação de tokens no servidor (`firebase-admin`).

### Planos e Assinaturas Mensais
- **Ativação controlada por pagamento:** o acesso aos módulos operacionais só é liberado após a confirmação administrativa do pagamento mensal.
- **Expiração automática (30 dias):** terminado o período pago, o sistema bloqueia automaticamente o acesso operacional até à confirmação de nova renovação, preservando todo o histórico.
- **Pagamentos manuais locais:** suporte a **Multicaixa Express** e **Transferência Bancária**, com painel administrativo para aprovar ou rejeitar comprovativos, suspender ou reativar empresas e acompanhar a receita confirmada.

| Funcionalidade | Básico (15.000 Kz/mês) | Profissional (35.000 Kz/mês) |
| --- | :---: | :---: |
| Utilizadores por empresa | Até 3 | Até 50 |
| Produtos cadastrados | Até 100 | Ilimitados* |
| Ponto de Venda (PDV) com venda sem cliente | Sim | Sim |
| Histórico de vendas e recibo imprimível | Sim | Sim |
| Controle de estoque e movimentações | Sim | Sim |
| Cadastro de clientes | Sim | Sim |
| Módulo Financeiro (contas a pagar/receber) | — | Sim |
| Relatórios gerenciais, DRE e gráficos | — | Sim |
| Exportação CSV e Backup completo em JSON | — | Sim |

*\*Limite técnico de segurança definido no plano.*

### Operação Comercial e Financeira
- **Ponto de Venda (PDV):** registo rápido de vendas com ou sem cliente identificado (*Cliente Balcão*), descontos, múltiplos métodos de pagamento (Multicaixa / TPA, Transferência Bancária, Dinheiro, Cartão de Crédito/Débito e PIX) e baixa automática no estoque.
- **Histórico preservado:** vendas e pagamentos não são apagados definitivamente; cancelamentos geram estorno de estoque e mantêm o rasto histórico.
- **Estoque e movimentações:** cadastro de produtos com SKU, custo, preço de venda, categoria e estoque mínimo, além de histórico completo de entradas, saídas, ajustes, vendas e estornos.
- **Financeiro (Plano Profissional):** contas a pagar e a receber, categorias de receita e despesa e controle de estado (*pago* / *pendente*).
- **Relatórios e DRE (Plano Profissional):** análise por período (7, 30, 90 ou 365 dias) com receita bruta, descontos, CMV, lucro bruto, despesas operacionais, lucro líquido, margem, produtos mais vendidos, vendas por método de pagamento e exportação em CSV.
- **Backup de dados (Plano Profissional):** exportação completa dos dados da empresa em formato JSON.

---

## Tecnologias Utilizadas

### Frontend
- **React 19** + **TypeScript**
- **Vite 8**
- **Tailwind CSS v4** (`@tailwindcss/vite`)
- **Recharts** (gráficos financeiros e indicadores)
- **Lucide React** (ícones)

### Backend
- **Node.js** + **Express 4** (`tsx`)
- **Zod** (validação de dados de entrada)
- **Firebase Admin SDK** (verificação de autenticação no servidor)

### Banco de Dados
- **PostgreSQL**
- **Drizzle ORM** + **pg** (`node-postgres`)
- **Drizzle Kit** (gestão de esquema)

---

## Estrutura do Projeto

```text
├── server.ts                  # Servidor Express, middlewares e rotas da API
├── index.html                 # Entrada HTML
├── package.json               # Scripts e dependências
├── src/
│   ├── App.tsx                # Aplicação principal e navegação por abas
│   ├── main.tsx               # Ponto de entrada React
│   ├── index.css              # Estilos globais (Tailwind CSS v4)
│   ├── shared/
│   │   └── types.ts           # Tipos partilhados, planos, moedas, formatadores e exportação CSV/JSON
│   ├── db/
│   │   ├── index.ts           # Pool PostgreSQL e instância Drizzle
│   │   ├── schema.ts          # Definição das 11 tabelas relacionais e relações
│   │   ├── drizzle.config.ts  # Configuração do Drizzle Kit
│   │   └── queries.ts         # Consultas e regras de negócio multi-empresa
│   ├── lib/
│   │   ├── firebase.ts        # Configuração Firebase no cliente
│   │   └── firebase-admin.ts  # Inicialização Firebase Admin no servidor
│   ├── middleware/
│   │   └── auth.ts            # Autenticação e extração do utilizador
│   └── components/
│       ├── LoginView.tsx          # Ecrã de início de sessão
│       ├── OnboardingView.tsx     # Registo de empresa ou aceitação de convite
│       ├── SubscriptionView.tsx   # Escolha de plano e submissão de pagamento manual
│       ├── AdminView.tsx          # Painel administrativo de confirmação de pagamentos
│       ├── TeamView.tsx           # Gestão de membros e convites da empresa
│       ├── DashboardView.tsx      # Indicadores gerais e estado vazio
│       ├── PosView.tsx            # Ponto de Venda (PDV)
│       ├── SalesView.tsx          # Histórico de vendas, cancelamento/estorno e recibos
│       ├── InventoryView.tsx      # Produtos e movimentações de estoque
│       ├── FinancialView.tsx      # Contas a pagar e a receber (Profissional)
│       └── ReportsView.tsx        # DRE, gráficos e exportação (Profissional)
```

---

## Modelo de Dados (PostgreSQL)

As tabelas principais definidas em `src/db/schema.ts` são:

1. `companies` — dados da empresa (nome, NIF, contactos, moeda)
2. `users` — utilizadores ligados à empresa, perfil e permissão de administrador da plataforma
3. `company_invites` — convites pendentes/aceites/revogados por e-mail
4. `subscriptions` — plano ativo/pendente/expirado/suspenso e data de expiração
5. `subscription_payments` — histórico de pagamentos manuais submetidos e revistos
6. `products` — catálogo de produtos, preços e saldos de estoque
7. `stock_movements` — trilha de auditoria de todas as alterações de estoque
8. `customers` — clientes cadastrados pela empresa
9. `sales` — cabeçalho das vendas (incluindo vendas sem cliente)
10. `sale_items` — itens vendidos com cópia de preço e custo unitário da época
11. `financial_entries` — lançamentos de receitas e despesas

---

## Resumo da API

- **Saúde:** `GET /api/health`
- **Conta e Empresa:** `GET /api/me`, `PATCH /api/me`, `POST /api/company/register`, `POST /api/invites/:id/accept`
- **Assinaturas:** `GET /api/subscription/payments`, `POST /api/subscription/payments`
- **Equipa:** `GET /api/company/team`, `POST /api/company/invites`, `DELETE /api/company/invites/:id`, `DELETE /api/company/members/:id`
- **Operação (exige assinatura ativa):**
  - `GET /api/dashboard`
  - `GET/POST /api/products`, `PATCH/DELETE /api/products/:id`, `POST /api/products/:id/stock`, `GET /api/stock-movements`
  - `GET/POST /api/customers`, `DELETE /api/customers/:id`
  - `GET/POST /api/sales`, `POST /api/sales/:id/cancel`
- **Plano Profissional (exige assinatura ativa + plano `profissional`):**
  - `GET /api/reports`
  - `GET/POST /api/financial`, `PATCH /api/financial/:id/status`, `DELETE /api/financial/:id`
  - `GET /api/backup`
- **Administração da Plataforma:**
  - `GET /api/admin/overview`
  - `POST /api/admin/payments/:id/review`
  - `POST /api/admin/companies/:id/subscription`

---

## Configuração e Execução

### Variáveis de Ambiente

Configure as variáveis de ligação ao PostgreSQL e do ambiente de execução:

```env
SQL_HOST="localhost"
SQL_USER="postgres"
SQL_PASSWORD="sua_password"
SQL_DB_NAME="caixaflux"
APP_URL="http://localhost:3000"
```

### Personalização do Administrador e Dados de Pagamento
- **E-mails de administradores da plataforma:** definidos na constante `PLATFORM_ADMIN_EMAILS` em `src/db/queries.ts`.
- **Planos, preços e dados bancários/Multicaixa:** definidos em `SUBSCRIPTION_PLANS` e `MANUAL_PAYMENT_INSTRUCTIONS` em `src/shared/types.ts`.

### Comandos

```bash
# Instalar dependências
npm install

# Iniciar em desenvolvimento (Express + Vite em http://localhost:3000)
npm run dev

# Verificar tipos TypeScript
npm run lint

# Gerar build de produção do frontend
npm run build

# Executar em produção
npm start
```

---

## Regras de Negócio Fundamentais

1. Uma empresa só consulta e altera os seus próprios dados (`companyId`).
2. Uma empresa pode ter múltiplos utilizadores com diferentes permissões.
3. O uso das funcionalidades operacionais exige uma assinatura ativa.
4. A assinatura só é ativada após confirmação manual do pagamento por um administrador da plataforma.
5. Uma venda pode ser registada sem cliente (*Cliente Balcão*).
6. O histórico de vendas e pagamentos é preservado e pode ser exportado em backup (Plano Profissional).
7. Expirado o prazo de 30 dias, o acesso operacional é bloqueado automaticamente até nova confirmação de pagamento.
