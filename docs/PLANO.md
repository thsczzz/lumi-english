# Lumi English: plano técnico (Fase 1)

> "Lumi" é um nome provisório. Nome, cores e mascote ficam em `src/config/brand.ts` e `src/app/globals.css` (tokens), para trocar em um só lugar.

## 1. Análise do ambiente

- Não havia código existente: o projeto começou do zero.
- Ambiente de desenvolvimento: Node 22, npm, Docker (usado para rodar o Supabase local nos testes), Next.js 16.5 (versão atual).
- Material recebido: duas imagens do mascote. Recortei o fundo e gerei 4 variações (feliz, piscando/acenando, ouvindo música, dormindo) em `public/mascot/`.
- A cor do mascote (#7D6CF7) virou a cor de destaque do tema. Vermelho e azul da bandeira do Reino Unido aparecem só em detalhes (streak, conquistas, alertas).

## 2. Arquitetura

```
Navegador (Next.js React, Tailwind)
  ├─ Player HTML5 + legendas WebVTT + rastreador de tempo efetivo
  ├─ Dicionário (clique na palavra da legenda)
  └─ Telas: dashboard, catálogo, exercícios, revisão, chat, admin
          │  (HTTPS, cookies de sessão Supabase)
          ▼
Servidor Next.js (Route Handlers e Server Actions, TypeScript)
  ├─ Camada de autenticação (Supabase Auth, cookies httpOnly)
  ├─ Motor de sessões de visualização (valida tempo assistido, cria checkpoints idempotentes)
  ├─ Camada de IA (interface de provedor → Anthropic Claude; prompts; validação Zod; registro de custo)
  ├─ Motor de aprendizagem (habilidades, revisão espaçada SM-2, XP, conquistas, recomendações)
  ├─ Planos e limites de uso (configuráveis no banco)
  └─ Rate limiting + logs estruturados
          │
          ▼
Supabase (PostgreSQL + Auth + Row Level Security)
Vídeos: URLs autorizadas (inicialmente Wikimedia Commons: domínio público / Creative Commons)
```

Princípios:
- Nenhuma chave de API no frontend. A chave da IA e a service-role do Supabase só existem no servidor.
- O navegador nunca decide sozinho quanto tempo foi assistido: ele envia "batimentos" com os trechos reproduzidos, e o servidor confere se o tempo é plausível (relógio real × velocidade) antes de dar crédito.
- Cada checkpoint de 5 minutos tem chave única (usuário, vídeo, número do checkpoint). Recarregar a página ou perder a conexão não gera outra atividade nem outra chamada de IA.
- Toda resposta da IA é JSON validado com Zod. Se vier inválida, o servidor tenta de novo uma vez e depois mostra erro claro.
- RLS em todas as tabelas: cada usuário só lê e escreve os próprios dados. Admin é verificado no servidor e no banco (`is_admin()`).

## 3. Estrutura de pastas

```
src/
  app/
    (marketing)/          landing page
    (auth)/               login, cadastro, esqueci a senha, redefinir senha
    (app)/                área logada: dashboard, catálogo, assistir, revisão, palavras, chat, perfil, conquistas, planos
    admin/                painel administrativo
    api/                  route handlers (sessões, atividades, dicionário, chat, admin...)
  components/             UI reutilizável (ui/, player/, learning/, layout/, mascot/)
  config/                 brand.ts, plans, constantes (intervalo de 5 min etc.)
  lib/                    utilitários puros (vtt, srs, watch-time, format) com testes
  server/
    ai/                   provider.ts, anthropic.ts, mock.ts, prompts/, schemas.ts, usage.ts
    learning/             skills, xp, achievements, recommendations
    supabase/             clientes server/admin
    security/             rate-limit, validação, admin guard
supabase/
  migrations/             schema SQL + RLS
  seed.sql                planos, categorias, conquistas
scripts/                  importação do catálogo demonstrativo
tests/                    testes unitários e de integração
docs/                     este plano e guias
```

## 4. Tecnologias e por quê

| Camada | Escolha | Motivo |
|---|---|---|
| Frontend + API | Next.js 16 (App Router) + TypeScript | Um só projeto para UI e backend seguro; deploy simples na Vercel |
| Estilo | Tailwind CSS 4 + tokens de tema | Rápido, consistente e fácil de trocar a identidade |
| Ícones | lucide-react | Conjunto consistente e leve |
| Banco/Auth | Supabase (Postgres, Auth, RLS) | Pedido no briefing; auth pronta, RLS nativa, plano grátis para começar |
| Validação | Zod | Valida entradas da API e respostas da IA |
| IA | Anthropic Claude (modelo configurável, padrão `claude-opus-5-5`) atrás de uma interface própria | Qualidade alta em ensino e JSON estruturado; trocar de provedor = novo arquivo em `server/ai/` |
| Vídeo | `<video>` HTML5 + WebVTT próprio | Sem dependências; legendas renderizadas por nós (necessário para clicar nas palavras) |
| Testes | Vitest (unitários e integração com Supabase local) | Rápido, TypeScript nativo |

## 5. Serviços externos necessários

1. **Supabase** (gratuito para começar): criar projeto, copiar URL, chave anon e service-role. Rodar as migrations.
2. **Anthropic API** (pago por uso): criar conta em console.anthropic.com e gerar uma API key.
3. **Hospedagem** (sugestão: Vercel, gratuita para começar) e um domínio quando houver nome definitivo.
4. **E-mail transacional** (opcional no início): o Supabase envia e-mails de recuperação de senha com limite baixo; para produção, configurar SMTP (ex.: Resend).
5. **Pagamentos** (fase futura): a arquitetura já tem planos, assinaturas e interface de gateway; integração real (Stripe ou Mercado Pago) não está feita.

## 6. Pontos de maior dificuldade técnica

1. **Tempo efetivo assistido**: ignorar pausas, abas em segundo plano, avanço manual e velocidade alterada; sobreviver a recarregamentos.
2. **Idempotência da geração de perguntas**: duas abas, F5 ou rede instável não podem gerar atividades duplicadas nem cobrar IA duas vezes.
3. **Qualidade das perguntas**: só usar o que está na transcrição; distribuir por habilidade conforme as dificuldades do aluno; validar JSON.
4. **Legendas clicáveis em tela cheia**: legendas próprias sobre o vídeo, inclusive em tela cheia e no celular.
5. **Conteúdo licenciado**: não há catálogo comercial; começamos com obras em domínio público e Creative Commons, com metadados de licença.
6. **Custo de IA**: limites por plano, cache de resultados, registro de tokens e custo médio por usuário.
7. **Formatos de vídeo**: WebM/VP9 funciona em Chrome, Edge, Firefox e Safari recente; para iPhones antigos o admin pode cadastrar uma fonte MP4 alternativa.

## 7. Cronograma por etapas

| Fase | Entregas | Como valido |
|---|---|---|
| 1. Planejamento | Este documento, schema do banco | Revisão |
| 2. Interface | Tema do mascote, componentes, layout responsivo, navegação | Build + revisão visual em desktop e mobile |
| 3. Funcionalidades | Auth completa, catálogo, player, legendas, pausa a cada 5 min | Testes de auth no Supabase local, testes do rastreador de tempo |
| 4. IA | Provedor Claude, geração/correção de perguntas, dicionário, personalização | Testes com provedor simulado + validação de schema |
| 5. Aprendizado | Dashboard, progresso, revisão espaçada, gamificação, chat | Testes unitários (SRS, XP, conquistas) |
| 6. Administração | CRUD de conteúdo, legendas, usuários, métricas, planos e limites | Testes de permissão (RLS e guarda de admin) |
| 7. Testes finais | Fluxo ponta a ponta, segurança, desempenho, README | Relatório de testes |
