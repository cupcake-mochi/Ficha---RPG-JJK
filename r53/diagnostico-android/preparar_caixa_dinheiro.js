'use strict';
// A caixa de dinheiro não engole valor (28/11/2026, pente fino final, bug 2). Na cópia 4, digitando valores em
// sequência rápida na caixa ± GASTO / GANHO (FICHA PESSOAL!O86), o Google entregou 2 execuções para 3 edições, duas
// vezes. O salarioGasto_ registrava o valor do evento e apagava a caixa sem olhar: o valor seguinte, já digitado, sumia
// sem ir para o EXTRATO (perdeu um 400). Agora a caixa só se apaga se ainda tiver o valor deste evento, como a caixa ±
// da vida (r53LivreDeltaExecutar_). A nota da O86 ganha uma frase para o número que ficar. Vem depois do
// preparar_portador_sem_trava.js na cadeia que reproduz o apps-script/Salarios.gs; teste em r53/testes/salario_lote.js.
//
// Nas oficiais o código do salário mora dentro do Codigo instalado (o arquivo que tem o salarioMissaoDireta_). O
// trecho para o console do editor troca os pares (o antigo exatamente uma vez), guarda o antes em
// window.__caixaDinheiroAntes e grava. Salvar depois (Ctrl+S). A nota da O86 de uma ficha já preparada não muda: o
// salarioPrepararCarteira_ só roda uma vez por ficha.
//
//   node r53/diagnostico-android/preparar_caixa_dinheiro.js            > trecho.js   (aplica)
//   node r53/diagnostico-android/preparar_caixa_dinheiro.js --reverter > trecho.js   (desfaz)
const vm = require('vm');
const PARES = [[
  "    .setNote('Digite o gasto (−500) ou o ganho (2000). O valor entra no saldo, a caixa limpa e o lançamento fica na aba oculta EXTRATO.');",
  "    .setNote('Digite o gasto (−500) ou o ganho (2000). O valor entra no saldo, a caixa limpa e o lançamento fica na aba oculta EXTRATO. Se um número ficar na caixa, o Google não entregou essa edição: apague e digite de novo.');"
], [
  "  salarioBloqueado_(ss,function(){\n    try {\n      if(v!==0){",
  "  salarioBloqueado_(ss,function(){\n    try {\n" +
  "      // 28/11/2026 (pente fino final, bug 2): com valores digitados em sequência rápida, o Google às vezes não entrega\n" +
  "      // uma das edições, e esta execução chega com a caixa já tendo o valor seguinte. Apagar sem olhar perdia esse\n" +
  "      // valor (um 400 sumiu sem ir para o extrato). Como na caixa ± da vida (r53LivreDeltaExecutar_), a caixa só se\n" +
  "      // apaga se ainda tiver o valor deste evento; outro número fica nela para o jogador ver. Lida sob a trava, antes\n" +
  "      // de escrever: reler depois das escritas forçaria um envio a mais.\n" +
  "      var naCaixa=salarioNumero_(caixa.getValue()),apagar=!isFinite(naCaixa)||naCaixa===v;\n" +
  "      if(v!==0){"
], [
  "        caixa.clearContent();SpreadsheetApp.flush();\n        props.setProperty('salario_extrato',String(n+1));\n      } else caixa.clearContent();",
  "        if(apagar)caixa.clearContent();SpreadsheetApp.flush();\n        props.setProperty('salario_extrato',String(n+1));\n      } else if(apagar)caixa.clearContent();"
]];

/** Função pura, igual no node e no navegador: cada trecho antigo uma vez, no fim de linha do próprio texto. */
function aplicar(texto, pares, onde) {
  const eol = texto.indexOf('\r\n') >= 0 ? '\r\n' : '\n';
  for (const [velho, novo] of pares) {
    const v = velho.split('\n').join(eol), n = texto.split(v).length - 1;
    if (n !== 1) throw new Error(onde + ': trecho antigo encontrado ' + n + ' vez(es): ' + velho.trim().split('\n')[0].slice(0, 60));
    texto = texto.replace(v, () => novo.split('\n').join(eol));
  }
  return texto;
}

/** O Salarios.gs (ou o Codigo instalado) com a troca; recusa se já tiver. */
function preparar(source) {
  if (source.indexOf('apagar=!isFinite(naCaixa)||naCaixa===v') >= 0) throw Error('caixa de dinheiro já presente');
  const out = aplicar(source, PARES, 'Caixa de dinheiro divergente');
  new vm.Script(out); return out;
}

function trecho(reverter = false) {
  const pares = reverter ? PARES.map(([a, b]) => [b, a]) : PARES;
  return 'await (async () => { try {\n' +
    'const pares = ' + JSON.stringify(pares) + ';\n' +
    'const aplicar = ' + aplicar.toString() + ';\n' +
    'const sha = async t => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))].map(b => b.toString(16).padStart(2, "0")).join("");\n' +
    'const cod = monaco.editor.getModels().filter(m => m.getValue().indexOf("function salarioMissaoDireta_(") >= 0);\n' +
    'if (cod.length !== 1) throw new Error("salarioMissaoDireta_ encontrado em " + cod.length + " arquivo(s)");\n' +
    'const antes = cod[0].getValue(), novo = aplicar(antes, pares, "salário instalado");\n' +
    'window.__caixaDinheiroAntes = antes;\n' +
    'cod[0].setValue(novo);\n' +
    'return JSON.stringify({ antes: (await sha(antes)).slice(0, 12), depois: (await sha(cod[0].getValue())).slice(0, 12), trechos: pares.length });\n' +
    '} catch (err) { return "ERRO: " + err.message; } })()';
}

if (require.main === module) process.stdout.write(trecho(process.argv.includes('--reverter')) + '\n');
module.exports = { PARES, aplicar, preparar, trecho };
