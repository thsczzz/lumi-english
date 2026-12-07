-- Conteúdo adicionado pelo administrador entra no ar na hora.
-- Licença, fonte e autorização continuam como campos opcionais (informativos).
alter table public.videos drop constraint if exists publish_requires_license;
alter table public.videos alter column is_published set default true;
alter table public.videos alter column is_demo set default false;

-- Publica tudo o que estava como rascunho/pendente.
update public.videos set is_published = true, updated_at = now() where not is_published;
