-- Permissões de API para os papéis do Supabase.
-- Projetos novos não concedem mais acesso automático às tabelas de public;
-- sem isto, anon/authenticated/service_role recebem "permission denied".
-- O acesso linha a linha continua controlado pelas políticas RLS.
grant usage on schema public to anon, authenticated, service_role;

grant all on all tables in schema public to anon, authenticated, service_role;
grant all on all sequences in schema public to anon, authenticated, service_role;
-- Funções: só service_role ganha execução geral; os REVOKEs anteriores continuam valendo.
grant execute on all functions in schema public to service_role;

alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to service_role;
