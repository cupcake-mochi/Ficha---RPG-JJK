'use strict';
// O shikigami de criação no R68, nas oficiais (28/11/2026, pente fino final, T45). O PR #165 levou o gerador e os
// remendos AQ01 (#89, preparar_criacao_nivel_fixo.js) e AQ02 (#90, preparar_nivel_obtido.js), mais o TR treinado (#95,
// tr_treinado_delta.json), para a regra do R68: a criada acompanha o seu nível até o último nível da Classe dela
// (R68, linhas 14387, 14530 e 15134). As oficiais receberam os três na rodada de 16/11, ainda com a regra do R66 (a
// criada conserva o nível de fabricação). Os preparadores antigos agora recusam as oficiais, porque o "depois" deles
// mudou. Este arquivo é a migração do R66 para o R68, em três partes:
//   1. as células da DADOS_INVOC (o estado final da cadeia #89 → #90 → #95, antes e depois da troca);
//   2. as notas da INVOCAÇÕES (cadeia #89 → #90);
//   3. os dados que o Codigo instalado guarda para restaurar essas células (r53CriacaoCarga_ e r53NivelCarga_): cada
//      item cujo "depois" ainda é o do R66 passa para o do R68. Nada mais muda nos dados.
// Cada parte confere o estado atual antes de trocar e recusa tudo se uma célula, nota ou item não bater.
//
//   node r53/diagnostico-android/preparar_criacao_r68.js --gerar     (refaz criacao_r68_migracao.json pelo git)
//   node r53/diagnostico-android/preparar_criacao_r68.js             > trecho.js (console do editor: os dados do Codigo)
//   node r53/diagnostico-android/preparar_criacao_r68.js --reverter  > trecho.js (desfaz)
// As células e as notas vão pela API, com prepararCelulas / prepararNotas e o retrato atual da planilha.
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const CAMINHO = path.join(__dirname, 'criacao_r68_migracao.json');
const D = 'r53/diagnostico-android/';
// As camadas na ordem em que as oficiais receberam, com o commit anterior à troca do R68.
const VALORES = [['criacao_nivel_fixo_plano.json', '62a0ba0^'], ['nivel_obtido_valores.json', '62a0ba0^'], ['tr_treinado_delta.json', '99d0ce2^']];
const NOTAS = [['criacao_nivel_fixo_notas.json', '62a0ba0^'], ['nivel_obtido_notas.json', '62a0ba0^']];
const migracao = () => JSON.parse(fs.readFileSync(CAMINHO, 'utf8'));

/** Estado final de cada alvo numa cadeia de camadas (a última que escreve vence; a cadeia precisa fechar). */
function final(camadas, chave) {
  const m = new Map();
  for (const camada of camadas) for (const d of camada) {
    const k = chave(d), prev = m.get(k);
    // A camada seguinte parte do que a anterior deixou, ou já chega ao mesmo final (o AQ02 de 16/11 já trazia o TR treinado).
    if (prev !== undefined && d.antes !== prev.depois && d.depois !== prev.depois) throw Error('Cadeia quebrada em ' + k);
    m.set(k, { ...d, antes: prev ? prev.antes : d.antes });
  }
  return m;
}
const kv = d => d.aba + '!' + d.r + ':' + d.c, kn = d => d.aba + '!' + d.a1;

/** A migração a partir das camadas antigas (git) e das atuais (repositório). */
function gerar(ler) {
  const par = (lista, chave) => {
    const velho = final(lista.map(([f, ref]) => ler(f, ref)), chave), novo = final(lista.map(([f]) => ler(f)), chave);
    if (velho.size !== novo.size) throw Error('Alvos diferentes entre o R66 e o R68');
    const out = [];
    for (const [k, v] of velho) {
      const n = novo.get(k);
      if (!n || n.antes !== v.antes) throw Error('Alvo sem par: ' + k);
      if (v.depois !== n.depois) { const { antes, depois, ...resto } = v; out.push({ ...resto, antes: v.depois, depois: n.depois }); }
    }
    return out;
  };
  // Os dados de restauração do Codigo guardam cada camada à parte (o AQ01 no r53CriacaoCarga_, o AQ02 no r53NivelCarga_).
  const camada = (v, n) => ({ valores: par([v], kv), notas: par([n], kn) });
  return { valores: par(VALORES, kv), notas: par(NOTAS, kn),
    dados: { r53CriacaoCarga_: camada(VALORES[0], NOTAS[0]), r53NivelCarga_: camada(VALORES[1], NOTAS[1]) } };
}

/** Pura: os dados de restauração (r53CriacaoCarga_ / r53NivelCarga_) do R66 para o R68, ou o contrário. */
function transformarDados(dados, m, reverter = false) {
  const de = reverter ? 'depois' : 'antes', para = reverter ? 'antes' : 'depois';
  const mapa = new Map(m.valores.map(d => [kv(d), d]).concat(m.notas.map(d => [kn(d), d])));
  const out = JSON.parse(JSON.stringify(dados));
  let trocados = 0;
  for (const [lista, chave] of [[out.valores, kv], [out.notas, kn]]) for (const d of lista || []) {
    const x = mapa.get(chave(d));
    if (!x) continue;
    if (d.depois === x[para]) throw Error('Criação R68: ' + chave(d) + ' já migrado');
    if (d.depois !== x[de]) throw Error('Criação R68: ' + chave(d) + ' divergente');
    d.depois = x[para]; trocados++;
  }
  return { dados: out, trocados };
}

const userValue = v => typeof v === 'number' ? { numberValue: v } : typeof v === 'string' && v.startsWith('=') ? { formulaValue: v } : { stringValue: v };
const coluna = a1 => [.../^([A-Z]+)/.exec(a1)[1]].reduce((n, l) => 26 * n + l.charCodeAt(0) - 64, 0) - 1;

/** As células pela API. snapshot = {locale, cells: [{aba, r, c, sheetId, value}]} com o valor ATUAL (fórmula em inglês,
 *  como a API devolve com valueRenderOption FORMULA). Recusa se algum alvo não estiver no R66 exato. */
function prepararCelulas(snapshot, reverter = false) {
  const m = migracao(), de = reverter ? 'depois' : 'antes', para = reverter ? 'antes' : 'depois';
  if (!snapshot || !Array.isArray(snapshot.cells) || snapshot.cells.length !== m.valores.length) throw Error('Retrato atual de valores obrigatório');
  const idx = new Map(snapshot.cells.map(d => [kv(d), d]));
  if (idx.size !== snapshot.cells.length) throw Error('Alvo duplicado');
  return m.valores.map(d => {
    const x = idx.get(kv(d));
    if (!x || !Number.isInteger(x.sheetId)) throw Error('Alvo ausente: ' + kv(d));
    if (String(x.value) !== String(d[de])) throw Error('Célula divergente do ' + (reverter ? 'R68' : 'R66') + ': ' + kv(d));
    return { updateCells: { start: { sheetId: x.sheetId, rowIndex: d.r - 1, columnIndex: d.c - 1 }, rows: [{ values: [{ userEnteredValue: userValue(d[para]) }] }], fields: 'userEnteredValue' } };
  });
}

/** As notas pela API. cells = [{aba, a1, sheetId, note}] com a nota atual. */
function prepararNotas(cells, reverter = false) {
  const m = migracao(), de = reverter ? 'depois' : 'antes', para = reverter ? 'antes' : 'depois';
  if (!Array.isArray(cells) || cells.length !== m.notas.length) throw Error('Retrato atual de notas obrigatório');
  return m.notas.map(d => {
    const x = cells.find(x => kn(x) === kn(d));
    if (!x || !Number.isInteger(x.sheetId) || x.note !== d[de]) throw Error('Nota divergente: ' + kn(d));
    const r = Number(/(\d+)$/.exec(d.a1)[1]) - 1;
    return { updateCells: { start: { sheetId: x.sheetId, rowIndex: r, columnIndex: coluna(d.a1) }, rows: [{ values: [{ note: d[para] }] }], fields: 'note' } };
  });
}

/** Node: troca os dados num texto de Codigo (para os testes e para conferir uma cópia fria do Codigo instalado). */
function prepararCodigo(src, reverter = false) {
  const m = migracao();
  let total = 0, out = src;
  for (const nome of ['r53CriacaoCarga_', 'r53NivelCarga_']) {
    const re = new RegExp('(function ' + nome + '\\(\\)\\{[^\\n]*?Utilities\\.base64Decode\\()("[A-Za-z0-9+/=]+")');
    const achou = out.match(re);
    if (!achou) throw Error('Criação R68: ' + nome + ' ausente');
    const dados = JSON.parse(zlib.gunzipSync(Buffer.from(JSON.parse(achou[2]), 'base64')).toString('utf8'));
    const r = transformarDados(dados, m.dados[nome], reverter);
    const gz = zlib.gzipSync(JSON.stringify(r.dados)); gz[9] = 3;
    out = out.replace(re, (s, a) => a + JSON.stringify(gz.toString('base64')));
    total += r.trocados;
  }
  const esperado = Object.values(m.dados).reduce((n, x) => n + x.valores.length + x.notas.length, 0);
  if (total !== esperado) throw Error('Criação R68: ' + total + ' itens trocados, esperado ' + esperado);
  return { codigo: out, trocados: total };
}

/** O trecho para o console do editor do Apps Script: mesma troca de prepararCodigo, no navegador. */
function trecho(reverter = false) {
  const m = migracao();
  return 'await (async () => { try {\n' +
    'const m = ' + JSON.stringify(m) + ';\n' +
    'const kv = ' + kv.toString() + ', kn = ' + kn.toString() + ';\n' +
    'const transformarDados = ' + transformarDados.toString() + ';\n' +
    'const b64 = { de: s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), para: u => btoa(Array.from(u, c => String.fromCharCode(c)).join("")) };\n' +
    'const abrir = async s => JSON.parse(await new Response(new Blob([b64.de(s)]).stream().pipeThrough(new DecompressionStream("gzip"))).text());\n' +
    'const fechar = async o => { const u = new Uint8Array(await new Response(new Blob([JSON.stringify(o)]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer()); u[9] = 3; return b64.para(u); };\n' +
    'const sha = async t => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))].map(b => b.toString(16).padStart(2, "0")).join("");\n' +
    'const cod = monaco.editor.getModels().filter(x => x.getValue().indexOf("function r53CriacaoCarga_(") >= 0);\n' +
    'if (cod.length !== 1) throw new Error("r53CriacaoCarga_ encontrado em " + cod.length + " arquivo(s)");\n' +
    'let texto = cod[0].getValue(), total = 0;\n' +
    'for (const nome of ["r53CriacaoCarga_", "r53NivelCarga_"]) {\n' +
    '  const re = new RegExp("(function " + nome + "\\\\(\\\\)\\\\{[^\\\\n]*?Utilities\\\\.base64Decode\\\\()(\\"[A-Za-z0-9+/=]+\\")");\n' +
    '  const achou = texto.match(re); if (!achou) throw new Error(nome + " ausente");\n' +
    '  const r = transformarDados(await abrir(JSON.parse(achou[2])), m.dados[nome], ' + reverter + ');\n' +
    '  const novo = JSON.stringify(await fechar(r.dados));\n' +
    '  texto = texto.replace(re, (s, a) => a + novo); total += r.trocados;\n' +
    '}\n' +
    'const esperado = Object.values(m.dados).reduce((n, x) => n + x.valores.length + x.notas.length, 0);\n' +
    'if (total !== esperado) throw new Error(total + " itens trocados, esperado " + esperado);\n' +
    'const antes = cod[0].getValue(); window.__criacaoR68Antes = antes;\n' +
    'cod[0].setValue(texto);\n' +
    'return JSON.stringify({ antes: (await sha(antes)).slice(0, 12), depois: (await sha(cod[0].getValue())).slice(0, 12), trocados: total });\n' +
    '} catch (err) { return "ERRO: " + err.message; } })()';
}

if (require.main === module) {
  if (process.argv.includes('--gerar')) {
    const { execFileSync } = require('child_process'), raiz = path.join(__dirname, '../..');
    const ler = (f, ref) => JSON.parse(ref ? execFileSync('git', ['show', ref + ':' + D + f], { cwd: raiz, encoding: 'utf8', maxBuffer: 1 << 26 }) : fs.readFileSync(path.join(raiz, D, f), 'utf8'));
    const m = gerar(ler);
    fs.writeFileSync(CAMINHO, JSON.stringify(m, null, 1) + '\n');
    console.log(JSON.stringify({ valores: m.valores.length, notas: m.notas.length }));
  } else process.stdout.write(trecho(process.argv.includes('--reverter')) + '\n');
}
module.exports = { CAMINHO, VALORES, NOTAS, migracao, final, gerar, transformarDados, prepararCelulas, prepararNotas, prepararCodigo, trecho };
