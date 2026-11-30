# Animações de batalha

## Plano implementado

1. Usar os eventos reais de cada rodada para apresentar preparação, ataque,
   impacto, erro, imunidade e nocaute.
2. Separar a animação da imagem em repouso do movimento de combate. Golpes
   físicos avançam em direção ao rival; especiais carregam energia e lançam
   um projétil. Fogo, água, elétrico, planta, gelo e os tipos psíquico/fantasma
   têm formas próprias; os 18 tipos têm uma cor de efeito.
3. Manter os tempos existentes: impacto em 620 ms, próxima ação em 1.100 ms.
   As durações CSS recebem os valores do motor para acompanhar a perda de vida.
4. Limitar deslocamento e partículas em telas de até 560 px e desativá-los com
   `prefers-reduced-motion: reduce`, mantendo mensagens e barras de vida.

## Organização

- `src/battle-animations.css`: movimentos, projéteis, partículas e acessibilidade.
- `src/components/BattleArena.jsx`: associa os resultados aos estados visuais.
- `src/services/battle.js`: inclui `damageClass` nos eventos de acerto e erro.
  Eventos antigos continuam funcionando por meio dos golpes do lutador.

O cálculo de dano, a dificuldade e os cronômetros não mudam. A arena é
compartilhada pelo treino, pela jornada e pelas salas multiplayer. Não há
novos serviços externos, sons ou bibliotecas de animação.

## Validação

```bash
npm ci
npm test
npm run build
```

Os testes montam o componente em um DOM isolado e controlam o tempo: verificam
a vida antes/depois do impacto, a ordem dos dois golpes, erro, imunidade,
nocaute, inversão dos lados no multiplayer, eventos antigos e cancelamento de
efeitos de uma rodada substituída. Não acessam o Firebase nem a PokéAPI.

Para revisão visual em um navegador, executar `npm run dev`, iniciar um treino
e comparar golpes físicos/especiais. Conferir em largura de 320 px e 390 px,
além do desktop, e com a preferência de movimento reduzido do sistema. Essa
revisão visual complementa os testes de DOM: estes não renderizam animações CSS.
