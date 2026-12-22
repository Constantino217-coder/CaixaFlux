# CaixaFlux

Sistema **SaaS multi-empresa** de gestão de vendas (PDV), fecho de caixa cego, controle de estoque inteligente, fluxo de caixa, câmbio diário e relatórios financeiros, com suporte a **Kwanza (AOA)**, **Real (BRL)**, **Euro (EUR)** e **Dólar (USD)**, e controle de assinaturas mensais com ativação mediante confirmação administrativa.

---

## Principais Funcionalidades

### Multi-empresa e Controle de Acesso
- **Isolamento total de dados:** cada empresa acede exclusivamente aos seus próprios produtos, clientes, vendas, fechos de caixa, câmbio, movimentações de estoque, lançamentos financeiros e pagamentos.
- **Equipa com vários utilizadores:** convite por e-mail com perfis de **Proprietário**, **Gestor** e **Vendedor**, respeitando o limite de utilizadores do plano.
- **Autenticação segura:** início de sessão via Firebase Authentication com validação de tokens no servidor (`firebase-admin`).

### Planos e Assinaturas Mensais
- **Ativação controlada por pagamento:** o acesso aos módulos operacionais só é liberado após a confirmação administrativa do pagamento mensal.
- **Expiração automática (30 dias):** terminado o período pago, o sistema bloqueia automaticamente o acesso operacional até à confirmação de nova renovação, preservando todo o histórico.
- **Pagamentos manuais com anexo de comprovativo:** suporte a **Multicaixa Express** e **Transferência Bancária**, com envio opcional de comprovativo em **PNG, JPG, WebP ou PDF (até 2 MB)** e pré-visualização autenticada tanto para a empresa como no painel administrativo.

| Funcionalidade | Básico (18.000 Kz/mês) | Profissional (49.000 Kz/mês) |
| --- | :---: | :---: |
| Utilizadores por empresa | Até 3 | Até 50 |
| Produtos cadastrados | Até 100 | Ilimitados* |
| Ponto de Venda (PDV) com venda sem cliente | Sim | Sim |
| **Fecho de Caixa Cego por turno** | **Sim** | **Sim** |
| **Anexo do comprovativo na assinatura** | **Sim** | **Sim** |
| Histórico de vendas e recibo imprimível | Sim | Sim |
| Controle de estoque e movimentações | Sim | Sim |
| Cadastro de clientes | Sim | Sim |
| **PDV Resiliente (Modo Offline + sincronização automática)** | — | **Sim** |
| **Câmbio Diário Integrado (AOA ↔ USD / EUR)** | — | **Sim** |
| **Previsão de Ruptura de Estoque e sugestão de compra** | — | **Sim** |
| Módulo Financeiro (contas a pagar/receber) | — | Sim |
| Relatórios gerenciais, DRE e gráficos | — | Sim |
| Exportação CSV e Backup completo em JSON | — | Sim |

*\*Limite técnico de segurança definido no plano.*

### Operação Comercial e Financeira
- **Ponto de Venda (PDV):** registo rápido de vendas com ou sem cliente identificado (*Cliente Balcão*), descontos, múltiplos métodos de pagamento (Multicaixa / TPA, Transferência Bancária, Dinheiro, Cartão de Crédito/Débito e PIX) e baixa automática no estoque.
- **PDV Resiliente — Modo Offline (Plano Profissional):** mantém o catálogo em cache local, permite registar vendas mesmo sem internet, coloca-as numa fila local segura e sincroniza automaticamente quando a ligação regressa (com proteção contra duplicação via `clientSaleId`).
- **Fecho de Caixa Cego por Turno (Básico e Profissional):** o operador informa o fundo de troco e os valores contados fisicamente sem ver os totais esperados pelo sistema; após confirmar, as diferenças são apuradas no servidor. No histórico, apenas **Proprietários** e **Gestores** veem o comparativo completo de sobras e quebras.
- **Câmbio Diário Integrado AOA ↔ USD / EUR (Plano Profissional):** sub-aba no módulo Financeiro com registo diário das taxas USD e EUR em Kwanzas, histórico, conversor rápido e exibição automática dos valores equivalentes em USD e EUR no total do PDV.
- **Previsão de Ruptura de Estoque (Plano Profissional):** sub-aba no módulo de Estoque que calcula a velocidade média diária de vendas dos últimos 30 dias, estima os dias de cobertura restantes por produto, classifica o risco (*Esgotado*, *Crítico ≤ 7 dias*, *Atenção ≤ 15 dias*, *Saudável*, *Sem giro*), sugere a quantidade de reposição e exporta a lista de compras em CSV.
- **Histórico preservado:** vendas e pagamentos não são apagados definitivamente; cancelamentos geram estorno de estoque e mantêm o rasto histórico.
- **Estoque e movimentações:** cadastro de produtos com SKU, custo, preço de venda, categoria e estoque mínimo, além de histórico completo de entradas, saídas, ajustes, vendas e estornos.
- **Financeiro (Plano Profissional):** contas a pagar e a receber, categorias de receita e despesa e controle de estado (*pago* / *pendente*).
- **Relatórios e DRE (Plano Profissional):** análise por período (7, 30, 90 ou 365 dias) com receita bruta, descontos, CMV, lucro bruto, despesas operacionais, lucro líquido, margem, produtos mais vendidos, vendas por método de pagamento e exportação em CSV.
- **Backup de dados (Plano Profissional):** exportação completa dos dados da empresa em formato JSON (inclui fechos de caixa e taxas de câmbio).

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
│   ├── App.tsx                # Aplicação principal, navegação e fila offline do PDV (Pro)
│   ├── main.tsx               # Ponto de entrada React
│   ├── index.css              # Estilos globais (Tailwind CSS v4)
│   ├── shared/
│   │   └── types.ts           # Tipos partilhados, planos, moedas, formatadores e exportação CSV/JSON
│   ├── db/
│   │   ├── index.ts           # Pool PostgreSQL e instância Drizzle
│   │   ├── schema.ts          # Definição das 13 tabelas relacionais e relações
│   │   ├── drizzle.config.ts  # Configuração do Drizzle Kit
│   │   └── queries.ts         # Consultas e regras de negócio multi-empresa
│   ├── lib/
│   │   ├── firebase.ts        # Configuração Firebase no cliente
│   │   └── firebase-admin.ts  # Inicialização Firebase Admin no servidor
│   ├── middleware/
│   │   └── auth.ts            # Autenticação e extração do utilizador
│   └── components/
│       ├── LoginView.tsx           # Ecrã de início de sessão
│       ├── OnboardingView.tsx      # Registo de empresa ou aceitação de convite
│       ├── SubscriptionView.tsx    # Escolha de plano, comprovativo em anexo e histórico
│       ├── ReceiptPreviewModal.tsx # Pré-visualização e descarga autenticada de comprovativos
│       ├── AdminView.tsx           # Painel administrativo de confirmação de pagamentos
│       ├── TeamView.tsx            # Gestão de membros e convites da empresa
│       ├── DashboardView.tsx       # Indicadores gerais e estado vazio
│       ├── PosView.tsx             # Ponto de Venda (PDV), modo offline (Pro) e câmbio equivalente (Pro)
│       ├── SalesView.tsx           # Histórico de vendas, cancelamento/estorno e recibos
│       ├── CashClosuresView.tsx    # Fecho de Caixa Cego por turno e histórico
│       ├── InventoryView.tsx       # Produtos, movimentações, previsão de ruptura (Pro) e clientes
│       ├── FinancialView.tsx       # Contas a pagar/receber e acesso ao câmbio diário (Pro)
│       ├── ExchangeRatesPanel.tsx  # Gestão de taxas AOA ↔ USD/EUR e conversor rápido (Pro)
│       └── ReportsView.tsx         # DRE, gráficos e exportação (Profissional)
```

---

## Modelo de Dados (PostgreSQL)

As tabelas principais definidas em `src/db/schema.ts` são:

1. `companies` — dados da empresa (nome, NIF, contactos, moeda)
2. `users` — utilizadores ligados à empresa, perfil e permissão de administrador da plataforma
3. `company_invites` — convites pendentes/aceites/revogados por e-mail
4. `subscriptions` — plano ativo/pendente/expirado/suspenso e data de expiração
5. `subscription_payments` — histórico de pagamentos manuais submetidos, revistos e anexo opcional do comprovativo (`receipt_name`, `receipt_mime`, `receipt_data`)
6. `products` — catálogo de produtos, preços e saldos de estoque
7. `stock_movements` — trilha de auditoria de todas as alterações de estoque
8. `customers` — clientes cadastrados pela empresa
9. `sales` — cabeçalho das vendas (inclui `client_sale_id` para sincronização offline idempotente)
10. `sale_items` — itens vendidos com cópia de preço e custo unitário da época
11. `financial_entries` — lançamentos de receitas e despesas
12. `cash_closures` — fechos de caixa cegos por turno com valores declarados, esperados e diferenças
13. `exchange_rates` — histórico diário de taxas de câmbio USD/EUR para AOA

---

## Resumo da API

- **Saúde:** `GET /api/health`
- **Conta e Empresa:** `GET /api/me`, `PATCH /api/me`, `POST /api/company/register`, `POST /api/invites/:id/accept`
- **Assinaturas e Comprovativos:** `GET /api/subscription/payments`, `POST /api/subscription/payments`, `GET /api/subscription/payments/:id/receipt`
- **Equipa:** `GET /api/company/team`, `POST /api/company/invites`, `DELETE /api/company/invites/:id`, `DELETE /api/company/members/:id`
- **Operação (exige assinatura ativa — Básico e Profissional):**
  - `GET /api/dashboard`
  - `GET/POST /api/products`, `PATCH/DELETE /api/products/:id`, `POST /api/products/:id/stock`, `GET /api/stock-movements`
  - `GET/POST /api/customers`, `DELETE /api/customers/:id`
  - `GET/POST /api/sales` (suporta `clientSaleId` idempotente), `POST /api/sales/:id/cancel`
  - `GET/POST /api/cash-closures`
- **Plano Profissional (exige assinatura ativa + plano `profissional`):**
  - `GET /api/reports`
  - `GET/POST /api/financial`, `PATCH /api/financial/:id/status`, `DELETE /api/financial/:id`
  - `GET/POST /api/exchange-rates`
  - `GET /api/inventory/forecast`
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
6. O histórico de vendas, fechos de caixa e pagamentos é preservado e pode ser exportado em backup (Plano Profissional).
7. Expirado o prazo de 30 dias, o acesso operacional é bloqueado automaticamente até nova confirmação de pagamento.
