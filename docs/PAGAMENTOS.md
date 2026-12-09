# Pagamentos (Cakto)

Não existe mais plano gratuito. Só usa o app quem tem assinatura ativa (ou é administrador).

| Plano | Preço | O que tem | Checkout (produto "APP ENG" na Cakto) |
|---|---|---|---|
| Premium | R$ 29,90/mês | 15 atividades/dia, catálogo (sem títulos exclusivos), glossário, revisão, estatísticas completas, progresso | Oferta "APP ENG": https://pay.cakto.com.br/33gc4sm_1439652 |
| Max | R$ 39,90/mês | Tudo do Premium + atividades sem limite + títulos exclusivos | Oferta "APP ENG Max": https://pay.cakto.com.br/xiafcps |

- `plans.checkout_url` guarda o link de cada plano (editável em Admin > Planos). Preço e limites também.
- "free" existe só como estado interno "sem assinatura": não aparece à venda e não dá acesso.
- Quem não assinou é mandado para `/planos` (páginas) ou recebe 402 `subscription_required` (API).

## Como o pagamento libera o acesso

1. O botão "Assinar" chama `POST /api/billing/checkout` com `{ plan }`, que devolve o link da Cakto com `?callback=<id do usuário assinado>`.
2. Depois do pagamento, a Cakto chama o webhook `POST /api/billing/cakto`.
3. O webhook confere a assinatura (`X-Cakto-Signature`, HMAC-SHA256 com o segredo do webhook; ou o campo `secret` do corpo), acha o usuário pelo `callback` (ou pelo e-mail da compra), descobre o plano pela oferta e grava em `subscriptions`.
   - `purchase_approved`, `subscription_created`, `subscription_renewed`, `subscription_late_recovered`, `subscription_resumed`: libera o plano por 33 dias (1 mês + folga).
   - `refund`, `chargeback`: tira o acesso na hora.
   - `subscription_canceled` e atrasos: nada muda; o acesso acaba sozinho no fim do período pago.
   - Renovação de um Premium enquanto o Max está ativo não rebaixa o usuário.
4. Todo evento fica salvo em `billing_events` (histórico e idempotência).

## Configuração (uma vez)

1. **Supabase**: rode a migração `supabase/migrations/20261209000001_cakto_billing.sql` (SQL Editor ou `npx supabase db push`).
2. **Cakto > Integrações > Webhooks > Adicionar**: URL `https://<seu site>/api/billing/cakto`, produto "APP ENG", eventos: compra aprovada, assinatura criada, renovada, atraso recuperado, retomada, reembolso e chargeback. Copie o **segredo** que a Cakto mostra.
3. **Vercel > Settings > Environment Variables**: `CAKTO_WEBHOOK_SECRET` = o segredo copiado. Faça um novo deploy.
4. (Opcional) Na Cakto, página de obrigado/redirecionamento após a compra: `https://<seu site>/planos?pago=1` (a página espera a confirmação e atualiza sozinha).

O app nunca recebe nem guarda dados de cartão: o checkout acontece na página da Cakto.

## Preço de fundador (oferta de lançamento)

1. Na Cakto, crie uma oferta nova no produto "APP ENG" para cada plano com o preço de fundador (ex.: "APP ENG Fundador" R$ 19,90 e "APP ENG Max Fundador" R$ 24,90, assinatura mensal).
2. No app, vá em **Admin > Lançamento > Oferta de lançamento**, cole o link de cada oferta, defina o preço, as vagas e ligue a oferta.
3. Enquanto a oferta vale (ligada, dentro do prazo e com vagas), a página inicial e a página de Planos mostram o preço de fundador, e o botão "Assinar" leva para a oferta especial. O webhook reconhece o plano pelo código da oferta, mesmo depois que a oferta for desligada.
4. Vagas usadas = assinaturas pagas pela Cakto. Quando acabam, o site volta sozinho para o preço normal. Quem já assinou continua pagando o preço de fundador (a Cakto renova a oferta original).

## Funil e lista de espera

- `funnel_events`: visitas na página inicial (uma por pessoa a cada 30 min), cadastros e cliques em "Assinar". Pagamentos vêm de `billing_events`.
- Origem: links com `?ref=instagram` (ou `?utm_source=`) ficam guardados 30 dias no navegador e aparecem por canal em Admin > Lançamento.
- `waitlist`: lista de espera da extensão para Netflix/Prime. Baixe em CSV pelo botão "Baixar planilha".
