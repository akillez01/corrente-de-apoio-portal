# DESIGN — Daime Solidariedade

Decisões visuais do portal. Leia antes de mexer em qualquer tela.

## Paleta (papéis)
| Papel | Cor |
|---|---|
| Fundo da página | `#F2F5F0` |
| Superfície (cartões, linhas da lista) | `#FFFFFF` |
| Tinta (títulos e texto corrido) | `#173A2C` / `#193B2F` (texto corrido `#22392E`) |
| Texto secundário | `#55695D` (notas `#6A7D71`, mínimo 13px) |
| Verde da marca (ação principal) | `#2A6249`, hover `#193B2F` |
| Campo escuro (cabeçalho, seção dos símbolos, selo) | `#173A2C` |
| Tons claros do verde (áreas, item ativo, botão secundário) | `#DCE6DD`, `#DCEADF`, `#E7EEE8` |
| Dourado (só em símbolos e destaques sobre o verde escuro) | `#E3B65A`, texto `#F4D58D` |
| Urgente | fundo `#F7E3DA`, texto `#8A3A1C` |
| Botão flutuante de ajuda | `#985C12` (contraste 5,4:1 com branco) |

## Tipografia
- Fraunces (`font-serif`) em títulos; Inter (`font-sans`) no resto. Nada de monoespaçada:
  números usam `tabular-nums`.
- Títulos com no máximo 2 linhas em 1440, 768 e 390px.
- Nada abaixo de 13px. Rótulos em frase, sem caixa alta espaçada.

## Forma
- Botões do site: pílula (`rounded-full`). Telas internas: `rounded-lg`.
- Cartões: `rounded-xl`/`rounded-2xl`, sem sombra e sem borda; separação por tom.
- Proibido: gradientes, vidro (`backdrop-blur`), sombra em elemento parado (só o que flutua),
  violeta/índigo, emoji na interface, rótulos minúsculos em caixa alta, `transition-all`.

## Símbolos
- O selo desenhado (`src/components/home/StarSeal.tsx`) é a estrela de seis pontas com a lua e
  a águia, em dourado sobre o verde escuro. É a marca do painel e aparece no hero e no fechamento.
- Textos dos símbolos em `src/lib/content/doutrina.ts`, com as fontes anotadas. Significados só
  com fonte (santodaime.org); onde não há fonte, o texto diz só o que o símbolo é.
- Fotos de terceiros: Wikimedia Commons, crédito obrigatório no rodapé da home.

## Movimento
- GSAP só via `src/lib/gsap.ts`. Animar só `transform` e `opacity` (exceção: traço do selo).
- Página pública: entrada do hero, respiração lenta e paralaxe da foto da Madrinha Rita, selo que
  se traça, partes das seções subindo em sequência, botões magnéticos (`data-magnetic`) e
  resposta ao toque (`data-press`).
- Telas internas: só feedback (hover, foco, toque). Nenhuma entrada animada.
- Sempre com `prefers-reduced-motion`; o conteúdo nunca depende do script para aparecer.

## Painel (telas internas)
- Estilo "accent ladder", plano aberto: barra lateral no fundo da página, grupos com rótulo
  cinza, item ativo em `#DCEADF`. No celular, topo de 56px e menu em tela cheia.
- Admin entra em `/admin` (Visão geral): filas da equipe com contagens reais e ação em cada uma.
