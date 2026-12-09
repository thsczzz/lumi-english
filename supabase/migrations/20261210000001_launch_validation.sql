-- Validação do lançamento: lista de espera da extensão, funil simples e oferta de lançamento.

-- Lista de espera da extensão para Netflix / Prime Video.
create table if not exists public.waitlist (
  id bigint generated always as identity primary key,
  email text not null,
  name text,
  whatsapp text,
  services text[] not null default '{}',   -- netflix, prime, disney, max, outro
  ref text,                                 -- de onde a pessoa veio (?ref=instagram)
  user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create unique index if not exists waitlist_email_key on public.waitlist (lower(email));
alter table public.waitlist enable row level security;
-- Sem políticas: só o servidor (service_role) lê e grava.
grant all on public.waitlist to service_role;

-- Funil: visitas na página inicial, cadastros e cliques em "Assinar".
-- Pagamentos vêm de billing_events (webhook da Cakto).
create table if not exists public.funnel_events (
  id bigint generated always as identity primary key,
  event text not null check (event in ('landing_view', 'signup', 'checkout_click', 'waitlist_join')),
  visitor text,                             -- id anônimo do navegador (para contar pessoas, não cliques)
  ref text,
  user_id uuid references auth.users(id) on delete set null,
  plan_id text,
  created_at timestamptz not null default now()
);
create index if not exists funnel_events_created_idx on public.funnel_events (created_at desc);
create index if not exists funnel_events_user_idx on public.funnel_events (user_id) where user_id is not null;
alter table public.funnel_events enable row level security;
grant all on public.funnel_events to service_role;

-- Oferta de lançamento (preço de fundador, decidido em 09/12/2026): os 30 primeiros pagam
-- R$ 19,90 (Premium) ou R$ 24,90 (Max) para sempre. Ofertas "APP ENG Fundador" e
-- "APP ENG Max Fundador" na Cakto. Editável ou desligável em /admin/lancamento.
insert into public.app_settings (key, value) values
  ('launch_offer', '{
    "enabled": true,
    "title": "Preço de fundador",
    "text": "Os 30 primeiros assinantes pagam o preço de lançamento para sempre, enquanto continuarem assinando.",
    "spots_total": 30,
    "ends_at": null,
    "plans": {
      "premium": {"price_cents": 1990, "checkout_url": "https://pay.cakto.com.br/htfotwq"},
      "max": {"price_cents": 2490, "checkout_url": "https://pay.cakto.com.br/x53iawn"}
    }
  }'::jsonb)
on conflict (key) do nothing;
