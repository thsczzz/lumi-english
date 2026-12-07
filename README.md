# Lumi English

Aplicativo (SaaS) para aprender inglês assistindo filmes, séries e vídeos. A cada **5 minutos de reprodução efetiva** o vídeo pausa e um professor de IA gera de 3 a 5 perguntas sobre o trecho assistido (vocabulário, listening, gramática, interpretação e expressões), corrige em português e adapta os próximos exercícios ao seu desempenho.

> "Lumi" é um nome provisório. Para trocar a marca, edite `src/config/brand.ts` e as imagens em `public/mascot/`.

## Sumário

1. [O que já funciona](#o-que-já-funciona)
2. [O que você precisa criar (contas e chaves)](#o-que-você-precisa-criar-contas-e-chaves)
3. [Rodar no seu computador](#rodar-no-seu-computador)
4. [Colocar no ar (produção)](#colocar-no-ar-produção)
5. [Configurações](#configurações)
6. [Conteúdo: regras de licença e como cadastrar](#conteúdo-regras-de-licença-e-como-cadastrar)
7. [Testes](#testes)
8. [Arquitetura e pastas](#arquitetura-e-pastas)
9. [Custos de IA](#custos-de-ia)
10. [Limitações conhecidas](#limitações-conhecidas)

## O que já funciona

| Área | Detalhes |
|---|---|
| Contas | Cadastro (nome, e-mail, senha), login, recuperação de senha por e-mail, sair, perfil e preferências |
| Nivelamento | Escolha de nível A1–C2 ou teste de 18 questões; meta diária |
| Catálogo | Filmes, curtas e documentários de domínio público ou Creative Commons, com filtros por nível, tipo e categoria, busca, "Recomendado para você", "Continuar assistindo" e página com origem e licença |
| Player | Play/pausa, volume, tela cheia, velocidade, avançar/voltar 10 s, barra de progresso, legendas EN/PT/ambas (WebVTT), atalhos de teclado, retoma de onde parou |
| Pausas | Conta só o tempo realmente reproduzido (avançar não conta, velocidade 2x conta em dobro só até o limite do relógio), resistente a recarregar a página, queda de conexão e várias abas; intervalo configurável |
| Professor de IA | Perguntas em JSON validado no servidor, explicação em português, estrutura da frase, exemplos, resumo com pontos fortes e fracos |
| Personalização | Desempenho por habilidade, próximas perguntas focadas nas fraquezas, sugestão de mudança de nível somente após 30+ respostas de 4+ atividades |
| Dicionário | Clique numa palavra da legenda: tradução, sentido no contexto, pronúncia (IPA + dica + áudio do navegador), exemplo e tradução, salvar |
| Minhas palavras | Lista, busca, filtros, revisão espaçada (SM‑2) com flashcards e quiz de múltipla escolha |
| Painel | Saudação, nível, tempo total, minutos da semana, palavras aprendidas, taxa de acertos, sequência, gráfico semanal, recomendações, último vídeo e próximas revisões |
| Gamificação | XP, níveis, sequência de dias, meta diária, 10 conquistas |
| Conversa com IA | Tira-dúvidas em português ou conversa em inglês no seu nível, com 5 situações simuladas (café, aeroporto, entrevista…) |
| Planos | Gratuito e Premium com limites diários configuráveis no painel; estrutura pronta para gateway de pagamento |
| Administração | Métricas (usuários, uso, custo de IA), cadastro/edição de conteúdo com licença obrigatória para publicar, upload/importação de legendas, categorias, usuários (conceder plano), planos, limites e intervalo das pausas |
| Segurança | Chaves só no servidor, RLS em todas as tabelas, validação com Zod, limite de requisições, orçamento diário de IA, gabarito nunca enviado antes da resposta, proteção SSRF, cabeçalhos de segurança |

## O que você precisa criar (contas e chaves)

Você precisa de **duas contas**. As duas têm plano gratuito para começar.

### 1. Supabase (banco de dados + login)

1. Crie uma conta em <https://supabase.com> e clique em **New project**. Escolha a região **South America (São Paulo)**, defina uma senha do banco e guarde-a.
2. Em **Project Settings → API** copie:
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - chave `anon` / `publishable` → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - chave `service_role` / `secret` → `SUPABASE_SERVICE_ROLE_KEY` (**secreta**: nunca coloque no código do navegador nem publique)
3. Em **Authentication → URL Configuration**:
   - **Site URL**: o endereço do seu site (ex.: `https://lumi.vercel.app`; no computador, `http://localhost:3000`)
   - **Redirect URLs**: adicione `https://SEU-DOMINIO/auth/callback` e `http://localhost:3000/auth/callback`
4. E-mails (confirmação e recuperação de senha): o Supabase envia poucos e-mails por hora no plano gratuito. Para produção, configure um SMTP próprio em **Authentication → SMTP Settings** (ex.: Resend, Brevo, Amazon SES).
5. Aplique o banco (veja [Colocar no ar](#colocar-no-ar-produção)).

### 2. Anthropic (inteligência artificial)

1. Crie uma conta em <https://console.anthropic.com>, adicione um método de pagamento e créditos em **Billing**.
2. Em **API Keys** crie uma chave e coloque em `ANTHROPIC_API_KEY`.
3. Em **Limits** defina um limite mensal de gasto (recomendado), além do `AI_DAILY_BUDGET_USD` do próprio app.

> Sem a chave, você ainda pode testar tudo no computador com `AI_PROVIDER=mock` (perguntas de teste marcadas com "[modo de teste]"). O modo mock é bloqueado em produção.

### Opcional

- **Vercel** (<https://vercel.com>) para hospedar o site.
- **GitHub** para guardar o código e publicar automaticamente na Vercel.
- **Gateway de pagamento** (Stripe, Mercado Pago ou Pagar.me) quando for cobrar de verdade: veja [docs/PAGAMENTOS.md](docs/PAGAMENTOS.md).

## Rodar no seu computador

Pré-requisitos: **Node.js 22+** e **Docker Desktop** (para o Supabase local). No Windows, use o PowerShell.

```bash
npm install
cp .env.example .env.local        # no Windows: copy .env.example .env.local

# Banco local (Docker precisa estar aberto)
npx supabase start                # mostra a API URL, anon key e service_role key
npx supabase db reset             # cria as tabelas e os dados iniciais
```

Cole no `.env.local` os valores mostrados pelo `supabase start` (API URL, anon key, service_role key). Para testar sem gastar com IA, use `AI_PROVIDER=mock`; para usar a IA de verdade, `AI_PROVIDER=anthropic` e sua `ANTHROPIC_API_KEY`.

```bash
npm run catalog:import            # importa os 10 títulos licenciados (legendas vêm do Wikimedia Commons)
npm run dev                       # abre em http://localhost:3000
```

Os e-mails do ambiente local (confirmação, recuperação de senha) aparecem em <http://127.0.0.1:54324>.

**Virar administrador**: crie sua conta pelo site e rode no banco (local: `npx supabase db query` ou o Studio em <http://127.0.0.1:54323>; produção: **SQL Editor** do Supabase):

```sql
update public.users_profiles set is_admin = true
where id = (select id from auth.users where email = 'seu-email@exemplo.com');
```

Depois disso o item **Administração** aparece no menu.

## Colocar no ar (produção)

1. **Banco**: no seu computador, conecte o projeto e envie as migrações e os dados iniciais:
   ```bash
   npx supabase login
   npx supabase link --project-ref SEU_PROJECT_REF     # está na URL do painel do projeto
   npx supabase db push --include-seed
   ```
2. **Catálogo**: com o `.env.local` apontando para o projeto de produção, rode `npm run catalog:import`.
3. **Site na Vercel**: importe o repositório, e em **Settings → Environment Variables** cadastre as mesmas variáveis do `.env.example` (com `AI_PROVIDER=anthropic` e `NEXT_PUBLIC_SITE_URL` com o seu domínio). Faça o deploy.
4. Atualize a **Site URL** e as **Redirect URLs** do Supabase com o domínio final.
5. Torne-se administrador (SQL acima).

## Configurações

Variáveis de ambiente (todas em `.env.example`):

| Variável | Para que serve |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Conexão pública com o Supabase (protegida pelas regras RLS) |
| `SUPABASE_SERVICE_ROLE_KEY` | Acesso total ao banco, **apenas no servidor** |
| `NEXT_PUBLIC_SITE_URL` | Endereço do site (links dos e-mails) |
| `AI_PROVIDER` | `anthropic` ou `mock` (mock só em desenvolvimento/testes) |
| `ANTHROPIC_API_KEY` | Chave da Anthropic |
| `AI_MODEL_QUESTIONS`, `AI_MODEL_DICTIONARY`, `AI_MODEL_CHAT` | Modelo por funcionalidade. Padrão `claude-opus-5-5`. Para economizar, `claude-sonnet-5-5` ou `claude-haiku-5-5` no dicionário e no chat |
| `AI_DAILY_BUDGET_USD` | Teto de gasto diário com IA; acima disso o app responde "volte mais tarde" em vez de gastar |
| `AI_FALLBACKS` | Troca automática de modelo se o principal estiver sobrecarregado (`on`/`off`) |
| `ALLOW_MOCK_AI` | Permite o mock num build de produção (só para testes automatizados) |

Configurações de negócio ficam **no banco** e são editadas em **Administração → Planos e configurações**: intervalo entre pausas (padrão 300 s), número de perguntas (3–5), palavras mínimas para gerar perguntas, respostas necessárias para sugerir troca de nível, preços, recursos e limites diários de cada plano.

Para trocar o provedor de IA (ex.: outro fornecedor), implemente a interface `AIProvider` em `src/server/ai/types.ts` e registre-a em `src/server/ai/index.ts`. Todo o restante do app usa apenas essa interface.

## Conteúdo: regras de licença e como cadastrar

O app **não** faz scraping de serviços de streaming e **não** hospeda filmes. Cada conteúdo aponta para um arquivo público cuja exibição é permitida, e **não pode ser publicado sem licença, fonte e URL** (regra no banco e no servidor).

O catálogo inicial (`data/catalog.json`) tem 10 títulos do Wikimedia Commons, todos com legenda em inglês:

| Título | Licença |
|---|---|
| Tears of Steel (2012), Elephants Dream (2006), Sintel (2010) | Creative Commons BY (Blender Foundation) |
| Duck and Cover (1951), The Dover Boys (1942), Around the Corner (1937) | Domínio público |
| Hubble 25 (NASA, 2015) | Domínio público (obra do governo dos EUA) |
| Night of the Living Dead (1968), Life with Father (1947), Cyrano de Bergerac (1950) | Domínio público |

Todos aparecem marcados como **conteúdo demonstrativo**. Para adicionar conteúdos próprios ou licenciados: **Administração → Conteúdos → Novo conteúdo**, informe a URL direta do vídeo (MP4/WebM), a capa, a licença/autorização e envie a legenda em inglês (`.vtt` ou `.srt`, ou uma URL https). Sem legenda em inglês o vídeo toca, mas não há perguntas.

## Testes

```bash
npm test                      # 25 testes de unidade (legendas, tempo efetivo, revisão espaçada, personalização…)
npm run typecheck             # TypeScript
npm run lint                  # ESLint

# Integração (20 testes: cadastro, RLS, admin, pausas, IA, respostas, XP, dicionário, limites)
npx supabase start && npx supabase db reset && npm run catalog:import
npm run build
ALLOW_MOCK_AI=true AI_PROVIDER=mock npx next start -p 3100      # em outro terminal
npm run test:integration
```

No Windows (PowerShell), o comando do servidor fica: `$env:ALLOW_MOCK_AI="true"; $env:AI_PROVIDER="mock"; npx next start -p 3100`.

## Arquitetura e pastas

- **Next.js 16** (App Router) com React 19, TypeScript e Tailwind CSS 4 — páginas e API no mesmo projeto.
- **Supabase**: Postgres, autenticação e Row Level Security. O navegador só lê o que as regras permitem; ações sensíveis passam por rotas do servidor que validam o usuário.
- **Anthropic Claude** atrás de uma interface própria, com saída estruturada validada por Zod, cache de dicionário, registro de custo por chamada e orçamento diário.

```
src/
  app/(marketing)     página inicial pública
  app/(auth)          entrar, cadastro, recuperar senha
  app/onboarding      boas-vindas e teste de nível
  app/(app)/…         área do aluno e /admin
  app/api/…           rotas do servidor (vídeo, atividades, dicionário, chat, admin…)
  components/         interface (player, painéis, cartões, admin)
  lib/                regras puras e testadas (legendas, tempo efetivo, SRS, XP, CEFR)
  server/             acesso a dados, IA, planos/limites, segurança
supabase/migrations   esquema do banco, regras RLS e funções
supabase/seed.sql     planos, limites, categorias, conquistas e configurações
data/catalog.json     catálogo licenciado de demonstração
scripts/              importação do catálogo
tests/                unidade e integração
docs/                 plano do projeto e integração de pagamentos
```

## Custos de IA

Cada pausa gera **uma** chamada (perguntas reaproveitadas se a página recarregar), cada palavra nova do dicionário gera uma chamada (cache global: a mesma palavra na mesma fala não é cobrada de novo) e cada mensagem do chat gera uma chamada. Só o texto da legenda do trecho é enviado, nunca o vídeo ou dados pessoais. O custo estimado de cada chamada fica em `ai_usage_log` e aparece em **Administração → Visão geral** (total de 30 dias e média por usuário).

Preços de referência por milhão de tokens (entrada/saída): Opus 5.5 US$ 4/20, Sonnet 5.5 US$ 2/10, Haiku 5.5 US$ 0,10/0,50. Confira sempre a página de preços da Anthropic.

## Limitações conhecidas

- **Pagamento** ainda não cobra: o botão "Assinar Premium" informa que o pagamento não está ativo. O administrador pode conceder Premium manualmente. Integração planejada em [docs/PAGAMENTOS.md](docs/PAGAMENTOS.md).
- Os vídeos do catálogo vêm dos servidores do Wikimedia Commons; se o Commons estiver lento, o player mostra um aviso para recarregar.
- A pronúncia usa a voz do próprio navegador/celular, então a qualidade varia de aparelho para aparelho.
- O catálogo inicial é pequeno (10 títulos) porque só inclui obras com licença verificada; conteúdos novos dependem de licenciamento.
