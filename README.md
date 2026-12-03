# CASINO ACADEMY — Poker, Cassino e Educação com IA

Aplicativo web (PWA) educacional e recreativo, com visual de luxo em **preto e dourado**. Inclui:

- Poker (Texas Hold'em e Omaha Pot-Limit) contra bots com perfis distintos.
- Jogos de cassino: Blackjack, Roleta e Baccarat.
- **Professor IA**, que analisa cada mão com matemática real.
- **Academia** com cursos, questionários e desbloqueio progressivo.
- Treinamentos, estatísticas, gamificação e painel administrativo.

> Fichas **virtuais**, sem valor monetário. Sem depósitos, saques ou prêmios. Uso exclusivo para maiores de 18 anos.

## Como rodar

O app usa módulos ES (`import`), por isso **precisa de um servidor HTTP**. Abrir o `index.html` direto (file://) não funciona.

```powershell
node tools/serve.mjs
```

Depois abra http://localhost:5173. Não há dependências nem etapa de build: só Node 18+.

Testes automáticos (35 testes sobre o avaliador de mãos, a matemática, o motor de poker, o blackjack, a roleta e o baccarat):

```powershell
node tests/run-tests.mjs
```

## As 5 áreas

| Área | O que tem |
|---|---|
| **Jogar** | Hold'em de 2 a 9 jogadores e Omaha Pot-Limit: blinds, botão, side pots, all-in, pote dividido e histórico. Também Blackjack (6 baralhos, S17, 3:2, double, split, modos de dificuldade e conselho de estratégia básica), Roleta Europeia e Americana (EV de cada aposta) e Baccarat (tabela oficial da terceira carta e bead road). |
| **Academia** | 8 trilhas e 34 módulos: Poker (15), Omaha, Blackjack, Roleta, Baccarat, Craps, Video Poker e Slots. Cada módulo tem lições, exemplo, botão "praticar" e questionário (aprovação com 2 de 3 acertos), e o próximo módulo só abre depois disso. |
| **Treinamento** | Exercícios infinitos e aleatórios: identificação de mãos, pot odds e outs, pré-flop por posição, estimativa de equidade, estratégia básica do blackjack e vantagem da casa. Inclui uma calculadora de equidade livre. |
| **Estatísticas** | Desempenho por modo, qualidade das decisões, erros mais frequentes com o módulo recomendado para cada um, e histórico de mãos com o relatório do Professor. |
| **Perfil** | Avatar, configurações, acessibilidade (texto grande, alto contraste, menos animação), lembrete de pausa, exportar, importar e zerar o progresso, certificados imprimíveis, conquistas e uso responsável. Dá acesso ao **Painel Admin**, onde se criam módulos personalizados. |

## Bots e Professor IA

- **5 perfis de bot**: Recreativo, Conservador (NIT), Agressivo (LAG), Estratégico (TAG) e Pro GTO. Cada mesa pode ter dificuldade Iniciante, Intermediário, Avançado ou Misto, ou usar um único perfil.
- O **Professor IA** não usa probabilidades inventadas. Os números vêm de:
  - equidade por Monte Carlo;
  - pot odds exatas;
  - outs que contam só as cartas que melhoram a *sua* mão;
  - fórmula de Chen no pré-flop.
- Cada decisão recebe uma nota. Os erros são classificados por categoria e cada categoria aponta o módulo da Academia que a corrige.

## Estrutura

```
index.html, style.css, sw.js, manifest.json, icon.svg
src/
  app.js            roteador (#/jogar, #/academia, …), cabeçalho, boas-vindas com verificação 18+
  state.js          estado global, XP, fichas, registro de erros
  core/             rng (CSPRNG + Fisher–Yates), pokerRules, equityEngine, pokerEngine, casinoRules
  ai/               botProfiles (5 perfis), aiCoach (Professor IA)
  academy/          curriculum (trilhas, módulos, questionários)
  training/         trainers (geradores de exercícios)
  services/         storageService (localStorage v2 + migração), gamification (níveis, metas, conquistas, certificados)
  ui/               dom (modais, toasts, cartas), audio (efeitos sintetizados)
  views/            lobby, poker, blackjack, roulette, baccarat, academy, training, stats, profile, admin
tests/run-tests.mjs
tools/serve.mjs     servidor estático local
```

## Limitações desta versão (precisam de backend)

Esta versão roda inteira no navegador e salva o progresso no `localStorage` do dispositivo. Para virar produto multiusuário, ainda faltam:

- Cadastro e login reais (e-mail e senha, recuperação de conta) e sincronização entre dispositivos.
- Validação das fichas e do XP no servidor, para evitar trapaça editando o `localStorage`.
- Painel admin multiusuário: papéis, moderação, gestão de usuários e relatórios globais.
- Hospedagem de vídeo-aulas, mesas multiplayer em tempo real entre humanos e vários idiomas.
- Verificação de idade documental. Hoje é uma autodeclaração.
