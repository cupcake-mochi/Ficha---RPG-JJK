# Pente final: o que vai pras oficiais · 28/11/2026

Os consertos do pente final de 27/11 que mexem em caixas ou código presos às oficiais. Tudo está pronto no
repositório e testado offline. **Nada foi aplicado nas oficiais.** Aplicar só com o Mizuki no PC e depois do backup
(a planilha no Drive e uma versão nova do projeto do Apps Script, como na rodada de 16/11).

## O que muda

| Preparador | O que leva | Onde |
|---|---|---|
| `preparar_caixa_dinheiro.js` (PR #164) | A caixa de dinheiro (FICHA PESSOAL!O86) só se apaga se ainda tiver o valor que registrou. | Codigo instalado (console) |
| `preparar_fracao_delta.js` | A fração nas caixas ±: o ganho arredonda para baixo, a perda para cima, e o ganho abaixo de 1 vale 1 (R68, Arredondamento). | Codigo instalado (console) |
| `preparar_criacao_r68.js` | O shikigami de criação no R68: acompanha o seu nível até o último nível da Classe dele. As oficiais têm a regra do R66 (AQ01 #89, AQ02 #90, TR treinado #95). | 37 células da DADOS_INVOC e 3 notas da INVOCAÇÕES (API), e os dados de restauração do Codigo (console) |
| `preparar_pente_final_oficiais.js` | **1.6:** o atributo com texto ("três") acende "Ponto em texto: escreva o número" (FICHA!Z15 e AK14). **L.4:** o nome do portador só com espaços dá "····" no número da CARTEIRA (AH2). | 3 células (API), o `R53_VERSAO_PUBLICA_` e os dados do `R53_MOLDE_API_` do Codigo (console) |

Cada preparador confere o estado de agora antes de trocar e recusa tudo se uma célula, nota ou trecho não bater.
Todos têm volta (`--reverter`).

## Ordem, em cada oficial (a Era primeiro; se der certo, o Ciclo)

1. **Backup:** cópia da planilha no Drive e versão nova do projeto ("Antes do pente final").
2. **Planilha, pela API** (o retrato atual com `valueRenderOption: FORMULA`, e só depois os pedidos):
   - `preparar_criacao_r68.js`: `prepararCelulas(retrato)` e `prepararNotas(notas)`;
   - `preparar_pente_final_oficiais.js`: `prepararCelulas(retrato)`.
3. **Codigo instalado, no console do editor**, um trecho por vez, conferindo o hash que cada um devolve:
   ```bash
   node r53/diagnostico-android/preparar_caixa_dinheiro.js > trecho-1.js
   node r53/diagnostico-android/preparar_fracao_delta.js > trecho-2.js
   node r53/diagnostico-android/preparar_criacao_r68.js > trecho-3.js
   node r53/diagnostico-android/preparar_pente_final_oficiais.js > trecho-4.js
   ```
   Depois, Ctrl+S, recarregar o editor e reler o arquivo.
4. **Ensaio na ficha:** "1,5" na caixa ± da vida (vida 10 vai a 11); "−1,5" (vai a 8); "três" num atributo (aviso); o
   nome do portador com espaços (número com "····"); uma criada no nível 6 com o personagem no 8 (nível 8).

## O que ficou de fora

- **"d20 − 1" nas caixas da FICHA e na rota de arma.** O bot lê essas caixas pela ANALISE com o padrão
  `d20\s*\+\s*(número)` (`Closure/src/closure_bot/ficha_derivados_b47.py`, `resultado_numerico`). "d20 − 1" deixaria
  de casar, e a conferência das contas derivadas acusaria erro. O caminho: primeiro o bot aceitar "d20 − N", depois a
  ficha.
- **N.3, o aviso do Buff com texto.** As caixas que mostram o Buff (Iniciativa, ataques, CD, Proteção) devolvem número
  ou "d20 + N", que outras contas e o bot leem. Pôr o aviso nelas quebraria quem lê. Falta escolher onde o aviso
  aparece (uma validação que só marca a célula, ou uma caixa de aviso à parte).
- **"ficha.livro" = "Ciclo Maldito R53" na ANALISE.** O bot exige esse texto exato
  (`Closure/src/carteira_viva/sondagem_modelo.py`). Trocar para R68 pede o bot aceitar os dois antes.
