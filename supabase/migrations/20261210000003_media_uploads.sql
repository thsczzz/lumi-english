-- Vídeos e capas enviados pelo admin direto do computador (Supabase Storage).
-- Bucket público: o player do Lumi toca o arquivo pelo link público. Só o servidor (chave secreta)
-- gera links de envio, então nenhum aluno consegue enviar ou apagar arquivos.
insert into storage.buckets (id, name, public)
values ('media', 'media', true)
on conflict (id) do update set public = true;
