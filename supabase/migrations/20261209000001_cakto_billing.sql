-- Fim do plano gratuito, novos planos Premium e Max, e pagamentos pela Cakto.
-- "free" continua existindo só como estado interno "sem assinatura" (não aparece em /planos e não dá acesso).

alter table public.plans add column if not exists checkout_url text;  -- link do checkout da Cakto

insert into public.plans (id, name, description, price_cents, features, catalog_limit, is_active, sort_order) values
  ('free', 'Sem assinatura', 'Assine para usar o app.', 0, '{"full_stats":false,"premium_catalog":false}', 6, false, 0)
on conflict (id) do update set name = excluded.name, description = excluded.description, is_active = false, sort_order = 0;

-- Premium: o que o antigo plano gratuito tinha + estatísticas completas e mais atividades.
insert into public.plans (id, name, description, price_cents, features, catalog_limit, is_active, sort_order, checkout_url) values
  ('premium', 'Premium', 'Aprenda inglês com séries e filmes, no seu ritmo.', 2990,
   '{"full_stats":true,"premium_catalog":false}', null, true, 1, 'https://pay.cakto.com.br/33gc4sm_1439652')
on conflict (id) do update set name = excluded.name, description = excluded.description, price_cents = excluded.price_cents,
  features = excluded.features, catalog_limit = excluded.catalog_limit, is_active = true, sort_order = 1, checkout_url = excluded.checkout_url;

-- Max: tudo o que o Premium tinha antes (catálogo completo, atividades ilimitadas, estatísticas completas).
insert into public.plans (id, name, description, price_cents, features, catalog_limit, is_active, sort_order, checkout_url) values
  ('max', 'Max', 'Tudo liberado: catálogo completo e atividades sem limite.', 3990,
   '{"full_stats":true,"premium_catalog":true}', null, true, 2, 'https://pay.cakto.com.br/xiafcps')
on conflict (id) do update set name = excluded.name, description = excluded.description, price_cents = excluded.price_cents,
  features = excluded.features, catalog_limit = excluded.catalog_limit, is_active = true, sort_order = 2, checkout_url = excluded.checkout_url;

insert into public.usage_limits (plan_id, metric, daily_limit) values
  ('free', 'activities', 0),
  ('premium', 'activities', 15),
  ('max', 'activities', null)
on conflict (plan_id, metric) do update set daily_limit = excluded.daily_limit;

-- Quem já tinha Premium (cortesia do admin) continua com tudo o que tinha: vira Max.
update public.subscriptions set plan_id = 'max' where plan_id = 'premium';

-- Eventos recebidos do webhook (idempotência + histórico para suporte).
create table if not exists public.billing_events (
  id text primary key,                -- "<evento>:<id do pedido>"
  provider text not null default 'cakto',
  event text not null,
  order_id text,
  user_id uuid references auth.users(id) on delete set null,
  plan_id text,
  customer_email text,
  status text,
  payload jsonb not null,
  created_at timestamptz not null default now()
);
alter table public.billing_events enable row level security;
-- Sem políticas: só o servidor (service_role) lê e grava.
grant all on public.billing_events to service_role;

-- Acha o usuário pelo e-mail usado na compra (quando o pagamento não veio do botão do app).
create or replace function public.user_id_by_email(p_email text)
returns uuid language sql stable security definer set search_path = public, auth as $$
  select id from auth.users where lower(email) = lower(trim(p_email)) limit 1
$$;
revoke all on function public.user_id_by_email(text) from public, anon, authenticated;
grant execute on function public.user_id_by_email(text) to service_role;

