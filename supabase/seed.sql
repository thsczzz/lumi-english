-- Dados de referência (planos, limites, categorias, conquistas, configurações).
-- O catálogo de vídeos é importado por `npm run catalog:import` (baixa as legendas das fontes autorizadas).

insert into public.app_settings (key, value, description) values
  ('checkpoint_interval_seconds', '300', 'Intervalo de reprodução efetiva entre pausas automáticas (segundos)'),
  ('questions_per_checkpoint', '{"min":3,"max":5}', 'Quantidade de perguntas por checkpoint'),
  ('min_transcript_words', '12', 'Mínimo de palavras de diálogo no trecho para gerar perguntas'),
  ('level_change_min_answers', '30', 'Respostas mínimas antes de sugerir mudança de nível')
on conflict (key) do nothing;

insert into public.plans (id, name, description, price_cents, features, catalog_limit, sort_order) values
  ('free', 'Gratuito', 'Comece a aprender com séries e filmes.', 0,
   '{"dictionary":true,"chat":true,"full_stats":false,"premium_catalog":false}', 6, 0),
  ('premium', 'Premium', 'Catálogo ampliado, mais IA e estatísticas completas.', 2990,
   '{"dictionary":true,"chat":true,"full_stats":true,"premium_catalog":true}', null, 1)
on conflict (id) do nothing;

insert into public.usage_limits (plan_id, metric, daily_limit) values
  ('free', 'ai_activities', 4),
  ('free', 'dictionary_lookups', 15),
  ('free', 'chat_messages', 10),
  ('premium', 'ai_activities', 40),
  ('premium', 'dictionary_lookups', 300),
  ('premium', 'chat_messages', 200)
on conflict do nothing;

insert into public.video_categories (slug, name, sort_order) values
  ('comedia','Comédia',1), ('drama','Drama',2), ('acao','Ação',3), ('romance','Romance',4),
  ('documentarios','Documentários',5), ('animacao','Animação',6), ('cotidiano','Cotidiano',7),
  ('conversacao','Conversação',8), ('negocios','Negócios',9), ('ficcao-cientifica','Ficção científica',10),
  ('terror','Terror',11), ('classicos','Clássicos',12)
on conflict (slug) do nothing;

insert into public.achievements (slug, title, description, icon, mascot, xp_reward, metric, threshold, sort_order) values
  ('first-checkpoint','Primeira pausa','Complete sua primeira atividade de um vídeo.','sparkles','wave',20,'activities_completed',1,1),
  ('first-episode','Primeiro episódio','Assista um conteúdo até o fim.','clapperboard','happy',50,'videos_completed',1,2),
  ('words-10','Colecionador','Salve 10 palavras.','book-marked','music',20,'words_saved',10,3),
  ('words-50','Primeiras 50 palavras','Salve 50 palavras na sua biblioteca.','library','music',80,'words_saved',50,4),
  ('streak-3','Pegando ritmo','Estude 3 dias seguidos.','flame','wave',30,'streak',3,5),
  ('streak-7','7 dias seguidos','Estude 7 dias consecutivos.','flame','happy',100,'streak',7,6),
  ('first-week','Primeira semana','Estude em 7 dias diferentes.','calendar-check','happy',60,'days_active',7,7),
  ('questions-100','100 perguntas','Responda 100 perguntas.','target','wave',100,'questions_answered',100,8),
  ('reviews-50','Memória afiada','Faça 50 revisões de vocabulário.','brain','sleep',60,'reviews_done',50,9),
  ('videos-5','Maratonista','Assista 5 conteúdos até o fim.','popcorn','music',150,'videos_completed',5,10)
on conflict (slug) do nothing;
