# Integração de pagamentos (planejada)

Hoje o app **não cobra**. A estrutura já existe para receber um gateway sem mudar o restante do código:

- `plans` (preço, recursos) e `usage_limits` (limites diários), editáveis no painel.
- `subscriptions` (uma por usuário): `plan_id`, `status` (`active`, `trialing`, `past_due`, `canceled`), `provider`, `provider_reference`, `current_period_end`.
- `getUserPlan()` em `src/server/plans.ts` decide o plano efetivo: assinatura ativa e não vencida, senão Gratuito.
- `POST /api/billing/checkout` hoje responde 501 ("pagamento ainda não configurado").

## Passos para ativar (ex.: Stripe ou Mercado Pago)

1. Criar a conta no gateway e o produto/preço mensal (R$ 29,90 ou o valor definido no painel).
2. Variáveis novas: `PAYMENT_PROVIDER`, `PAYMENT_SECRET_KEY`, `PAYMENT_WEBHOOK_SECRET` (somente no servidor).
3. Em `/api/billing/checkout`: criar a sessão de checkout no gateway com `client_reference_id = user.id` e devolver a URL.
4. Criar `/api/billing/webhook`: validar a assinatura do webhook, e em pagamento aprovado/renovado/cancelado fazer `upsert` em `subscriptions` (`provider`, `provider_reference`, `status`, `current_period_end`). Tratar eventos repetidos de forma idempotente pelo id do evento.
5. Página "Gerenciar assinatura" (portal do cliente do gateway) para cancelar ou trocar cartão.
6. Nota fiscal e termos de uso/privacidade antes de cobrar.

O app nunca deve receber nem guardar dados de cartão: o checkout acontece na página do gateway.
