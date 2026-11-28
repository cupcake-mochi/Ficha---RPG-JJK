'use strict';
// A fração nas caixas ± arredonda (28/11/2026, pente fino final). Na cópia 4, o "1,5" na caixa ± da vida deixou a
// vida em 8,5. O Mizuki decidiu: fração arredonda pra baixo. É o Arredondamento do R68 (LIVRO-COMPLETO, linha 215:
// custos para cima, ganhos para baixo, ganho abaixo de 1 vale 1; linha 1372: o dano fracionário recebido arredonda
// para cima). O Math.floor do passo faz as duas coisas: +1,5 cura 1, −1,5 tira 2, +0,5 cura 1, −0,5 tira 1.
//
// A conta mora em duas funções iguais: o aplicaPasso_ do módulo (caixas ± das invocações e o aplicarDelta_) e a cópia
// r53LivrePasso_ do atalho (as caixas ± da FICHA). O apps-script/Codigo.gs e o r53/atalho_livre.gs já têm a troca. O
// recursos_fila_runtime.gs (o remendo que as oficiais já receberam) guarda o aplicaPasso_ de antes, e o teste
// r53/testes/recursos_fila_incremental.js compara com o Codigo.gs desfeito por este arquivo.
//
// Nas oficiais as duas funções moram no Codigo instalado (o arquivo com o "function aplicaPasso_("). O trecho para o
// console do editor troca os dois pares (cada antigo exatamente uma vez), guarda o antes em window.__fracaoDeltaAntes
// e grava. Salvar depois (Ctrl+S).
//
//   node r53/diagnostico-android/preparar_fracao_delta.js            > trecho.js   (aplica)
//   node r53/diagnostico-android/preparar_fracao_delta.js --reverter > trecho.js   (desfaz)
const vm = require('vm');
const CORPO = "  atual = Number(atual) || 0;\n" +
  "  var maximoZero = max === 0 || (typeof max === 'string' && max.trim() !== '' && Number(max) === 0);\n" +
  "  max = Number(max) || 0;\n" +
  "  temp = Math.max(0, Number(temp) || 0);\n" +
  "  passo = Number(passo) || 0;\n";
const NOVAS = "  // Fração (R68, Arredondamento): o ganho arredonda para baixo e a perda para cima; o ganho abaixo de 1 vale 1.\n" +
  "  if (passo !== Math.floor(passo)) passo = passo > 0 && passo < 1 ? 1 : Math.floor(passo);\n";
const par = nome => ['function ' + nome + '(atual, max, temp, passo) {\n' + CORPO,
  'function ' + nome + '(atual, max, temp, passo) {\n' + CORPO + NOVAS];
// 0: o módulo (apps-script/Codigo.gs); 1: o atalho (r53/atalho_livre.gs). O Codigo instalado das oficiais tem os dois.
const PARES = [par('aplicaPasso_'), par('r53LivrePasso_')];
const MARCA = 'if (passo !== Math.floor(passo)) passo =';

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

/** O Codigo instalado (os dois pares) ou um arquivo do repositório (só os pares escolhidos); recusa se já tiver. */
function preparar(source, quais = [0, 1]) {
  if (source.indexOf(MARCA) >= 0) throw Error('fração do ± já presente');
  const out = aplicar(source, quais.map(i => PARES[i]), 'Fração do ± divergente');
  new vm.Script(out); return out;
}

/** O contrário, para os testes que comparam o repositório com o que as oficiais têm hoje. */
function reverter(source, quais = [0, 1]) {
  return aplicar(source, quais.map(i => [PARES[i][1], PARES[i][0]]), 'Fração do ± ausente');
}

function trecho(desfazer = false) {
  const pares = desfazer ? PARES.map(([a, b]) => [b, a]) : PARES;
  return 'await (async () => { try {\n' +
    'const pares = ' + JSON.stringify(pares) + ';\n' +
    'const aplicar = ' + aplicar.toString() + ';\n' +
    'const sha = async t => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))].map(b => b.toString(16).padStart(2, "0")).join("");\n' +
    'const cod = monaco.editor.getModels().filter(m => m.getValue().indexOf("function aplicaPasso_(") >= 0);\n' +
    'if (cod.length !== 1) throw new Error("aplicaPasso_ encontrado em " + cod.length + " arquivo(s)");\n' +
    'const antes = cod[0].getValue(), novo = aplicar(antes, pares, "Codigo instalado");\n' +
    'window.__fracaoDeltaAntes = antes;\n' +
    'cod[0].setValue(novo);\n' +
    'return JSON.stringify({ antes: (await sha(antes)).slice(0, 12), depois: (await sha(cod[0].getValue())).slice(0, 12), trechos: pares.length });\n' +
    '} catch (err) { return "ERRO: " + err.message; } })()';
}

if (require.main === module) process.stdout.write(trecho(process.argv.includes('--reverter')) + '\n');
module.exports = { PARES, aplicar, preparar, reverter, trecho };
