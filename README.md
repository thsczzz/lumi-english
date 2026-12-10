# Lumi English

Streaming de filmes e séries para aprender inglês (SaaS). A cada **10 minutos de reprodução efetiva** o vídeo pausa e mostra de 3 a 5 perguntas **escritas por você no painel** sobre o trecho já assistido (vocabulário, listening, gramática, interpretação e expressões), com correção e explicação em português. As palavras do **glossário** de cada vídeo ficam clicáveis na legenda e podem ser salvas para revisão.

O app **não usa inteligência artificial** nem depende de nenhuma API paga: todo o conteúdo pedagógico é cadastrado pelo administrador.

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
| `SUPABASE_JWT_SECRET` | Opcional. Só para projetos com a chave JWT antiga (HS256): permite conferir o login no próprio servidor, sem consultar o Supabase a cada página. Com as chaves novas (ECC), deixe vazio |

Configurações de negócio ficam **no banco** e são editadas em **Administração → Planos e configurações**: intervalo entre pausas (padrão 600 s = 10 min), número máximo de perguntas por pausa (padrão 5), respostas necessárias para sugerir troca de nível, preços, recursos e limites diários de cada plano.

## Conteúdo: licença, perguntas e glossário

O admin cadastra vídeos de qualquer fonte (link, YouTube/Vimeo, página de outro site ou arquivo enviado; veja [Qualquer fonte de vídeo](#qualquer-fonte-de-vídeo)) e é responsável pelos direitos do que publica. O app não importa nem raspa conteúdo de outros sites.

O catálogo inicial (`data/catalog.json`) tem 14 títulos, todos com legenda em inglês. A maioria toca direto do Wikimedia Commons; três filmes da Blender tocam pelo **player oficial do YouTube** (canal Blender Studio), com as legendas do Commons:

| Título | Licença |
|---|---|
| Tears of Steel (2012), Elephants Dream (2006), Sintel (2010) | Creative Commons BY (Blender Foundation) |
| Duck and Cover (1951), The Dover Boys (1942), Around the Corner (1937) | Domínio público |
| Hubble 25 (NASA, 2015) | Domínio público (obra do governo dos EUA) |
| Life with Father (1947), Cyrano de Bergerac (1950) | Domínio público |
| His Girl Friday (1940), A Star Is Born (1937) | Domínio público (EUA e Brasil) |
| Sprite Fright (2021), Charge (2022), via YouTube | Creative Commons BY 4.0 (Blender Studio) |
| Cosmos Laundromat (2015), via YouTube | Creative Commons BY-SA 3.0 (Blender Foundation) |

Todos aparecem marcados como **conteúdo demonstrativo**. Para adicionar conteúdos próprios ou licenciados: **Administração → Conteúdos → Novo conteúdo**, cole o link do vídeo (qualquer fonte, veja abaixo) ou envie o arquivo do computador, informe a capa, e envie a legenda em inglês (`.vtt` ou `.srt`, ou uma URL https). O conteúdo entra no ar assim que é salvo; licença e fonte são opcionais.

**Domínio público no Brasil:** pela Lei 9.610 (art. 44), filmes ficam protegidos por 70 anos contados de 1º de janeiro do ano seguinte ao lançamento. Só filmes lançados até 1955 estão livres aqui, mesmo que já sejam domínio público nos EUA (por isso *Night of the Living Dead*, de 1968, saiu do catálogo).

### Qualquer fonte de vídeo

O campo "Link do vídeo" aceita:

- **Arquivo direto** (MP4, WebM, MOV...) e **transmissão HLS** (`.m3u8`, via hls.js): toca no player do Lumi, tudo sincronizado.
- **YouTube e Vimeo**: player oficial, com legendas, glossário e perguntas embaixo (detalhes abaixo).
- **Página de outro site** (Google Drive, Dailymotion, Archive.org, players de CDN, ou o código `<iframe>` colado): o vídeo aparece dentro do Lumi. O Lumi não lê o tempo desse player, então legendas e pausas seguem um relógio que o aluno liga junto com o vídeo. Para forçar esse modo num link qualquer, marque "Este link abre uma página" (a URL ganha `#lumi-embed`).
- **Arquivo do computador**: "Escolher vídeo" envia direto para o Supabase Storage (bucket público `media`, criado pela migração `20261210000003_media_uploads.sql`). O limite por arquivo é o do plano do Supabase (50 MB no gratuito).

O admin é responsável pelos direitos do que cadastra.

### Vídeos do YouTube e do Vimeo

Cole o link normal do vídeo (ex.: `https://www.youtube.com/watch?v=...`, `https://youtu.be/...` ou `https://vimeo.com/123456`) no campo de URL do vídeo. O vídeo continua hospedado e exibido pela plataforma, no player oficial dela; o Lumi só acompanha o tempo do vídeo para mostrar legendas, glossário e as pausas com perguntas. Use só vídeos do **canal oficial** do dono e que permitam incorporação.

As regras do YouTube proíbem colocar qualquer coisa por cima do player, então nesses vídeos as legendas, o glossário e as perguntas aparecem **embaixo** do vídeo, e a tela cheia do Lumi mostra o vídeo com as legendas logo abaixo. A legenda precisa ser enviada no painel (o Lumi não baixa legendas do YouTube) e precisa ter a mesma duração do vídeo do canal.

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
- Só **Tears of Steel** e **Elephants Dream** vêm com perguntas e glossário prontos. Os outros 8 títulos tocam sem pausas até você cadastrar perguntas para eles.
- O catálogo inicial é pequeno (10 títulos) porque só inclui obras com licença verificada; conteúdos novos dependem de licenciamento.
