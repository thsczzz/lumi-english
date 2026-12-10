# Extensão Lumi English (Chrome)

Coloca as ferramentas do Lumi por cima da Netflix, do Prime Video e do YouTube no Chrome do computador:
legenda em inglês com palavras clicáveis, salvar em Minhas palavras (no Lumi), repetir fala e pausas com perguntas.

O filme continua vindo da conta do próprio aluno. A extensão só lê a legenda que o player já mostra na tela.

## Instalar para testar
1. Abra `chrome://extensions` no Chrome.
2. Ligue **Modo do desenvolvedor** (canto superior direito).
3. Clique em **Carregar sem compactação** e escolha esta pasta (`extensao`).
4. Entre no Lumi (https://lumi-english-ten.vercel.app) nesse mesmo Chrome.
5. Abra um vídeo na Netflix, Prime Video ou YouTube e ligue a legenda em **inglês** no player.

## Arquivos
- `manifest.json`: permissões e sites.
- `content.js`: lê a legenda da tela e desenha a interface (shadow DOM).
- `lib.js`: palavras e perguntas de lacuna (mesma lógica de `src/lib/byo.ts`).
- `background.js`: salva as palavras em `/api/vocabulary` com o login do Lumi.
- `popup.html` / `popup.js`: liga/desliga, esconder legenda original, intervalo das perguntas.
