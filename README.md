# Lumi English

Aplicativo (SaaS) para aprender inglês assistindo filmes, séries e vídeos. A cada **10 minutos de reprodução efetiva** o vídeo pausa e mostra de 3 a 5 perguntas **escritas por você no painel** sobre o trecho já assistido (vocabulário, listening, gramática, interpretação e expressões), com correção e explicação em português. As palavras do **glossário** de cada vídeo ficam clicáveis na legenda e podem ser salvas para revisão.

A única parte com inteligência artificial é **opcional e fica só no painel**: o botão **Gerar com IA** cria rascunhos de perguntas (e sugestões de glossário) a partir da legenda em inglês, e o administrador revisa e publica. O aluno nunca conversa com IA, e sem a chave `ANTHROPIC_API_KEY` o app funciona normalmente com perguntas escritas à mão.

> "Lumi" é um nome provisório. Para trocar a marca, edite `src/config/brand.ts`, as cores e fontes em `src/app/globals.css` (bloco `@theme`) e `src/app/layout.tsx`, e as imagens em `public/mascot/`.

## Sumário

1. [O que já funciona](#o-que-já-funciona)
2. [O que você precisa criar (contas e chaves)](#o-que-você-precisa-criar-contas-e-chaves)
3. [Rodar no seu computador](#rodar-no-seu-computador)
4. [Colocar no ar (produção)](#colocar-no-ar-produção)
5. [Configurações](#configurações)
6. [Conteúdo: licença, perguntas e glossário](#conteúdo-licença-perguntas-e-glossário)
7. [Testes](#testes)
8. [Arquitetura e pastas](#arquitetura-e-pastas)
9. [Limitações conhecidas](#limitações-conhecidas)

## O que já funciona

| Área | Detalhes |
|---|---|
| Contas | Cadastro (nome, e-mail, senha), login, recuperação de senha por e-mail, sair, perfil e preferências |
| Nivelamento | Escolha de nível A1–C2 ou teste de 18 questões; meta diária |
| Catálogo | Filmes, curtas e documentários de domínio público ou Creative Commons, com filtros por nível, tipo e categoria, busca, "Recomendado para você", "Continuar assistindo" e página com origem e licença |
| Player | Play/pausa, volume, tela cheia, velocidade, avançar/voltar 10 s, barra de progresso, legendas EN/PT/ambas (WebVTT), atalhos de teclado, retoma de onde parou |
| Pausas | Conta só o tempo realmente reproduzido (avançar não conta, velocidade 2x conta em dobro só até o limite do relógio), resistente a recarregar a página, queda de conexão e várias abas; intervalo configurável |
| Perguntas | Cadastradas por vídeo, com o momento em que a fala acontece; o aluno só recebe perguntas de trechos que já assistiu e nunca a mesma duas vezes; explicação em português, estrutura da frase, exemplo e resumo com pontos fortes e fracos |
| Personalização | Desempenho por habilidade; entre as perguntas disponíveis, o app prioriza as habilidades mais fracas e o nível do aluno; sugestão de mudança de nível somente após 30+ respostas de 4+ atividades |
| Glossário | Termos cadastrados por vídeo aparecem sublinhados na legenda; ao clicar: tradução, sentido no contexto, classe gramatical, pronúncia (IPA + áudio do navegador), exemplo e tradução, salvar em Minhas palavras |
| Minhas palavras | Lista, busca, filtros, revisão espaçada (SM‑2) com flashcards e quiz de múltipla escolha |
| Painel | Saudação, nível, tempo total, minutos da semana, palavras aprendidas, taxa de acertos, sequência, gráfico semanal, recomendações, último vídeo e próximas revisões |
| Gamificação | XP, níveis, sequência de dias, meta diária, 10 conquistas |
| Planos | Gratuito e Premium com limites diários configuráveis no painel; estrutura pronta para gateway de pagamento |
| Administração | Métricas (usuários, uso, perguntas e termos cadastrados, vídeos sem perguntas), cadastro/edição de conteúdo com licença obrigatória para publicar, editor de perguntas e glossário (com importação em lote), upload/importação de legendas, categorias, usuários (conceder plano), planos, limites e intervalo das pausas |
| Segurança | Chaves só no servidor, RLS em todas as tabelas, validação com Zod, limite de requisições, banco de perguntas invisível para o aluno, gabarito nunca enviado antes da resposta, proteção SSRF, cabeçalhos de segurança |

## O que você precisa criar (contas e chaves)

Você precisa de **uma conta só**, o Supabase, que tem plano gratuito para começar.

### Supabase (banco de dados + login)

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

### Opcional

- **Vercel** (<https://vercel.com>) para hospedar o site.
- **GitHub** para guardar o código e publicar automaticamente na Vercel.
- **Anthropic** (<https://console.anthropic.com>) para gerar perguntas com IA: veja [Perguntas com IA](#perguntas-com-ia).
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

Cole no `.env.local` os valores mostrados pelo `supabase start` (API URL, anon key, service_role key).

```bash
npm run catalog:import            # importa os 10 títulos licenciados, legendas, perguntas e glossários de data/content
npm run dev                       # abre em http://localhost:3000
```

**Velocidade**: escolha para o projeto do Supabase a região mais perto de quem usa (South America, São Paulo) e, em **Project Settings → JWT Keys**, migre para as chaves novas (ECC). Assim o app confere o login sem ir ao Supabase e cada página faz só uma ida ao banco.

**Para usar o app no dia a dia, rode a versão otimizada**: `npm run local` (gera o build e abre em <http://localhost:3000>). O `npm run dev` recompila cada página na primeira vez que você abre, então é bem mais lento; use-o só enquanto estiver mexendo no código.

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
   Isso aplica todas as migrações, inclusive a `20261207000005_api_grants.sql`, que dá às chaves do Supabase (anon, authenticated e service_role) acesso às tabelas. Projetos novos do Supabase não dão esse acesso sozinhos; sem essa migração o app mostra erros de "permission denied". Se você aplicar o SQL à mão pelo editor do painel, rode os arquivos de `supabase/migrations` em ordem.
2. **Catálogo**: com o `.env.local` apontando para o projeto de produção, rode `npm run catalog:import`.
3. **Site na Vercel**: importe o repositório, e em **Settings → Environment Variables** cadastre as mesmas variáveis do `.env.example` (com `NEXT_PUBLIC_SITE_URL` apontando para o seu domínio). Faça o deploy.
4. Atualize a **Site URL** e as **Redirect URLs** do Supabase com o domínio final.
5. Torne-se administrador (SQL acima).

## Configurações

Variáveis de ambiente (todas em `.env.example`):

| Variável | Para que serve |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Conexão pública com o Supabase (protegida pelas regras RLS) |
| `SUPABASE_SERVICE_ROLE_KEY` | Acesso total ao banco, **apenas no servidor** |
| `NEXT_PUBLIC_SITE_URL` | Endereço do site (links dos e-mails) |
| `ANTHROPIC_API_KEY` | Opcional. Liga o botão **Gerar com IA** no painel (perguntas automáticas). Veja [Perguntas com IA](#perguntas-com-ia) |
| `ANTHROPIC_MODEL` | Opcional. Modelo usado na geração; padrão `claude-opus-5-5` |
| `SUPABASE_JWT_SECRET` | Opcional. Só para projetos com a chave JWT antiga (HS256): permite conferir o login no próprio servidor, sem consultar o Supabase a cada página. Com as chaves novas (ECC), deixe vazio |

Configurações de negócio ficam **no banco** e são editadas em **Administração → Planos e configurações**: intervalo entre pausas (padrão 600 s = 10 min), número máximo de perguntas por pausa (padrão 5), respostas necessárias para sugerir troca de nível, preços, recursos e limites diários de cada plano.

## Conteúdo: licença, perguntas e glossário

O app **não** faz scraping de serviços de streaming e **não** hospeda filmes. Cada conteúdo aponta para um arquivo público cuja exibição é permitida, e **não pode ser publicado sem licença, fonte e URL** (regra no banco e no servidor).

O catálogo inicial (`data/catalog.json`) tem 10 títulos do Wikimedia Commons, todos com legenda em inglês:

| Título | Licença |
|---|---|
| Tears of Steel (2012), Elephants Dream (2006), Sintel (2010) | Creative Commons BY (Blender Foundation) |
| Duck and Cover (1951), The Dover Boys (1942), Around the Corner (1937) | Domínio público |
| Hubble 25 (NASA, 2015) | Domínio público (obra do governo dos EUA) |
| Night of the Living Dead (1968), Life with Father (1947), Cyrano de Bergerac (1950) | Domínio público |

Todos aparecem marcados como **conteúdo demonstrativo**. Para adicionar conteúdos próprios ou licenciados: **Administração → Conteúdos → Novo conteúdo**, informe a URL direta do vídeo (MP4/WebM) e a capa, e envie a legenda em inglês (`.vtt` ou `.srt`, ou uma URL https). O conteúdo entra no ar assim que é salvo; licença e fonte são opcionais.

### Como funcionam as pausas

- O app conta só o tempo realmente reproduzido. A cada 10 minutos (configurável) ele procura perguntas **ativas** daquele vídeo cujo momento já passou e que o aluno ainda não respondeu, e mostra até 5 delas.
- Se não houver nenhuma disponível, **o vídeo não pausa**. Um vídeo sem perguntas cadastradas toca do início ao fim sem interrupção.
- Perguntas que sobram numa pausa (mais de 5 no mesmo trecho) ficam para a pausa seguinte. Ao terminar o vídeo, se passaram 30 s ou mais desde a última pausa, aparece uma pausa final com o que restou.

### Cadastrar perguntas

Em **Administração → Conteúdos → (vídeo)**, na seção **Perguntas**:

- **Nova pergunta**: momento do vídeo (`m:ss`), habilidade, nível (opcional), enunciado em português, fala citada (o editor mostra a legenda daquele momento; clique para usar), 2 a 4 alternativas com a correta marcada, explicação, nota de estrutura e exemplo.
- **Importar**: cole um JSON com várias perguntas de uma vez, no formato abaixo. Os arquivos `data/content/tears-of-steel.json` e `data/content/elephants-dream.json` são exemplos completos (8 e 9 perguntas conferidas com a legenda).

```json
[
  {
    "time_seconds": 27,
    "skill": "vocabulary",
    "cefr_level": "B1",
    "prompt": "O que Thom quer dizer com \"we have to follow our passions\"?",
    "quote": "Look Celia, we have to follow our passions.",
    "options": ["Temos que seguir nossas paixões", "Temos que esquecer o passado", "Temos que seguir as regras"],
    "correct_index": 0,
    "explanation_pt": "\"Follow\" é seguir; \"passions\" são paixões.",
    "structure_note": "have to + verbo = obrigação",
    "examples": [{ "en": "You have to try it.", "pt": "Você tem que experimentar." }]
  }
]
```

`skill` aceita `vocabulary`, `listening`, `grammar`, `interpretation` ou `expressions`. `cefr_level`, `structure_note` e `examples` são opcionais.

### Perguntas com IA

Na seção **Perguntas** de cada vídeo, o botão **Gerar com IA** lê a legenda em inglês e pede ao Claude (Anthropic) perguntas espalhadas pelo vídeo, no nível do conteúdo, com o momento logo depois da fala, alternativas, explicação em português, estrutura e exemplo. Filmes longos são divididos em trechos de 20 minutos.

- As perguntas entram como **Rascunho** (o aluno não vê). Revise, edite ou apague, e clique em **Publicar rascunhos**.
- Perguntas já cadastradas não são apagadas nem repetidas; dá para gerar de novo para completar.
- Marcando **Sugerir termos para o glossário**, os termos sugeridos entram direto no glossário do vídeo (apague o que não quiser).
- Em **Administração → Conteúdos**, o quadro **Perguntas com IA em lote** gera para todos os vídeos que têm legenda em inglês e ainda não têm perguntas, um por vez.
- Custo aproximado: centavos de dólar por episódio curto e menos de US$ 1 por filme de 2 horas.

**Ligar a IA** (uma vez só):

1. Em <https://console.anthropic.com>, crie a conta, adicione créditos em **Settings → Billing** e crie uma chave em **Settings → API Keys** (começa com `sk-ant-`).
2. Na Vercel, abra o projeto → **Settings → Environment Variables**, crie `ANTHROPIC_API_KEY` com a chave (marque Production e Preview) e salve.
3. Em **Deployments**, no último deploy, clique em **⋯ → Redeploy**. Pronto: o botão aparece funcionando no painel.

No computador, coloque a mesma linha no `.env.local`.

### Cadastrar o glossário

Na seção **Glossário** do mesmo vídeo, adicione termos um a um ou use **Importar** com uma linha por termo:

```
termo ; tradução ; sentido no contexto ; exemplo em inglês ; tradução do exemplo
freaked out ; apavorado ; muito assustado, em pânico ; I was freaked out. ; Eu fiquei apavorado.
```

O termo precisa aparecer na legenda em inglês para ficar clicável (o painel avisa quando não aparece). Expressões de várias palavras funcionam; os termos mais longos têm prioridade.

### Arquivos de conteúdo

`npm run catalog:import` também lê `data/content/<slug>.json` (com `questions` e `glossary`). As perguntas só são inseridas se o vídeo ainda não tiver nenhuma, para não apagar o que você editou no painel; os termos do glossário são atualizados pelo texto do termo.

## Testes

```bash
npm test                      # 31 testes de unidade (legendas, tempo efetivo, revisão espaçada, glossário, escolha de perguntas…)
npm run typecheck             # TypeScript
npm run lint                  # ESLint

# Integração (25 testes: cadastro, RLS, admin, assinatura/Cakto, pausas, perguntas, glossário, respostas, XP, limites)
# O app de teste precisa de CAKTO_WEBHOOK_SECRET=segredo-de-teste
npx supabase start && npx supabase db reset && npm run catalog:import
npm run build
npx next start -p 3100        # em outro terminal
npm run test:integration
```

## Arquitetura e pastas

- **Next.js 16** (App Router) com React 19, TypeScript e Tailwind CSS 4 — páginas e API no mesmo projeto.
- **Supabase**: Postgres, autenticação e Row Level Security. O navegador só lê o que as regras permitem; ações sensíveis passam por rotas do servidor que validam o usuário.
- **Zod** valida tudo o que chega às rotas do servidor.

```
src/
  app/(marketing)     página inicial pública
  app/(auth)          entrar, cadastro, recuperar senha
  app/onboarding      boas-vindas e teste de nível
  app/(app)/…         área do aluno e /admin
  app/api/…           rotas do servidor (vídeo, atividades, vocabulário, admin…)
  components/         interface (player, painéis, cartões, admin)
  lib/                regras puras e testadas (legendas, tempo efetivo, SRS, XP, CEFR, glossário)
  server/             acesso a dados, perguntas, planos/limites, segurança
supabase/migrations   esquema do banco, regras RLS e funções
supabase/seed.sql     planos, limites, categorias, conquistas e configurações
data/catalog.json     catálogo licenciado de demonstração
data/content/         perguntas e glossários prontos por vídeo
scripts/              importação do catálogo
tests/                unidade e integração
docs/                 integração de pagamentos
```

## Limitações conhecidas

- **Pagamento** pela Cakto: sem plano gratuito, planos Premium (R$ 29,90) e Max (R$ 39,90). O webhook libera o acesso sozinho; o administrador também pode conceder um plano manualmente. Veja [docs/PAGAMENTOS.md](docs/PAGAMENTOS.md).
- Os vídeos do catálogo vêm dos servidores do Wikimedia Commons; se o Commons estiver lento, o player mostra um aviso para recarregar.
- A pronúncia usa a voz do próprio navegador/celular, então a qualidade varia de aparelho para aparelho.
- Só **Tears of Steel** e **Elephants Dream** vêm com perguntas e glossário prontos. Os outros títulos tocam sem pausas até você cadastrar perguntas (à mão ou com **Gerar com IA**).
- As perguntas geradas por IA podem ter erros: por isso entram como rascunho e só aparecem para o aluno depois que você publica.
- O catálogo inicial é pequeno (10 títulos) porque só inclui obras com licença verificada; conteúdos novos dependem de licenciamento.
