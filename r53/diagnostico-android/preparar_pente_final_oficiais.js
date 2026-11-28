'use strict';
// Dois avisos do pente final que mexem em caixas presas às oficiais (28/11/2026, com o ok do Mizuki):
//   - 1.6: texto que não é número num atributo ("três") valia 0 em silêncio. As caixas FICHA!Z15 (pontos de atributo)
//     e FICHA!AK14 (pontos de Corpo) passam a dizer "Ponto em texto: escreva o número". Gerador: ficha_automatica.py.
//   - L.4: o nome do portador só com espaços saía "Nº M-1.0-   " no número da CARTEIRA (AH2). Agora passa pelo TRIM e
//     dá "····", igual ao nome vazio. Gerador: cabecalho.py. O molde da versão pública (R53_VERSAO_PUBLICA_, no
//     Codigo.gs e no versao_publica.gs) muda junto e aceita a forma antiga, que o módulo antigo das oficiais ainda traz.
//
// Três partes:
//   1. a camada do modelo para os comparadores (explicar, comparar, reverterModelo), com o delta do gerador em
//      pente_final_oficiais_delta.json (3 caixas);
//   2. as células das oficiais pela API (prepararCelulas): Z15 e AK14 saem do "depois" do #98, e a AH2 sai do
//      "depois" da versão pública ("Nº M-"&"1.0"&...);
//   3. o Codigo instalado, pelo trecho do console: o R53_VERSAO_PUBLICA_ e a conferência dele, e os dados do
//      R53_MOLDE_API_ (as duas caixas da FICHA), para o onEdit devolver a fórmula nova a quem apagar a caixa.
//
//   node r53/diagnostico-android/preparar_pente_final_oficiais.js <gs-antes> <gs-depois>  (refaz o delta)
//   node r53/diagnostico-android/preparar_pente_final_oficiais.js --codigo <Codigo-antes.gs> (refaz os pares do Codigo)
//   node r53/diagnostico-android/preparar_pente_final_oficiais.js            > trecho.js   (aplica no editor)
//   node r53/diagnostico-android/preparar_pente_final_oficiais.js --reverter > trecho.js   (desfaz)
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const CAMINHO = path.join(__dirname, 'pente_final_oficiais_delta.json');
const CODIGO = path.join(__dirname, 'pente_final_oficiais_codigo.json');
const TEXTO_PONTO = '"Ponto em texto: escreva o número"';
const NOME_VELHO = 'IF(FICHA!$AB$2="","····",UPPER(LEFT(FICHA!$AB$2,4)))';
const NOME_NOVO = 'IF(TRIM(FICHA!$AB$2)="","····",UPPER(LEFT(TRIM(FICHA!$AB$2),4)))';
const PONTOS = { '15:26': 'atributo', '14:37': 'corpo' };

/** As 5 caixas de entrada que a fórmula dos pontos lê, na ordem da fórmula. */
const entradas = f => [...f.matchAll(/IFERROR\(VALUE\((\$[A-Z]+\$\d+)&""\),0\)<0/g)].map(m => m[1]);
const emTexto = rs => 'OR(' + rs.map(r => 'AND(' + r + '&""<>"",ISERROR(VALUE(' + r + '&"")))').join(',') + ')';

/** Depois = antes com a troca; nada mais muda. Devolve undefined para o que não é desta camada. */
function explicar(aba, pos, antes) {
  if (typeof antes !== 'string') return undefined;
  if (aba === 'FICHA' && PONTOS[pos]) {
    const rs = entradas(antes);
    if (rs.length !== 5) return undefined;
    const aviso = 'IF(' + emTexto(rs) + ',' + TEXTO_PONTO + ',';
    if (PONTOS[pos] === 'atributo') return antes.startsWith('=IF(OR(') ? '=' + aviso + antes.slice(1) + ')' : undefined;
    const ini = '="Pontos de Marco de Corpo Disponíveis - "&';
    return antes.startsWith(ini + 'IF(OR(') ? ini + aviso + antes.slice(ini.length) + ')' : undefined;
  }
  if (aba === 'CARTEIRA' && pos === '2:34' && antes.split(NOME_VELHO).length === 2) return antes.replace(NOME_VELHO, () => NOME_NOVO);
  return undefined;
}

function comparar(base, atual) {
  const { expandir } = require('../testes/expansao_domada_modelo');
  const assert = require('node:assert/strict');
  assert.deepEqual(atual.map(a => a.nome), base.map(a => a.nome), 'Abas divergentes');
  const delta = [];
  let posicoes = 0;
  for (const [i, a] of base.entries()) {
    const b = atual[i];
    const estrutura = ({ vals, abaixo, geracao, ...resto }) => resto;
    assert.deepEqual(estrutura(b), estrutura(a), 'Estrutura ' + a.nome);
    const o = expandir(a), d = expandir(b);
    for (const pos of new Set([...o.keys(), ...d.keys()])) {
      posicoes++;
      if (o.get(pos) === d.get(pos)) continue;
      assert.equal(explicar(a.nome, pos, o.get(pos)), d.get(pos), 'Mudança fora do molde: ' + a.nome + '!' + pos);
      const [r, c] = pos.split(':').map(Number);
      delta.push({ aba: a.nome, r, c, antes: o.get(pos), depois: d.get(pos) });
    }
  }
  assert.deepEqual(delta.map(d => d.aba + '!' + d.r + ':' + d.c).sort(), ['CARTEIRA!2:34', 'FICHA!14:37', 'FICHA!15:26'], 'Esperadas 3 caixas');
  return { delta, abas: base.length, posicoes };
}

// Comparadores históricos: devolve o modelo ao estado anterior. Atômico: confere tudo antes de gravar.
function reverterModelo(abas, delta = JSON.parse(fs.readFileSync(CAMINHO, 'utf8'))) {
  const ops = delta.map(d => {
    const aba = abas.find(a => a.nome === d.aba);
    if (!aba) throw Error('Pente final das oficiais: aba ' + d.aba + ' ausente');
    const v = aba.vals.filter(v => v[0] === d.r && v[1] === d.c);
    if (v.length !== 1 || v[0][2] !== d.depois) throw Error('Pente final das oficiais divergente: ' + d.aba + '!' + d.r + ',' + d.c);
    return [v[0], d.antes];
  });
  ops.forEach(([v, antes]) => { v[2] = antes; });
  return abas;
}

/** As células das oficiais: o que elas têm hoje (o "depois" do #98 e o da versão pública) e o que passam a ter. */
function plano() {
  const delta = JSON.parse(fs.readFileSync(CAMINHO, 'utf8'));
  const vp = JSON.parse(fs.readFileSync(CODIGO, 'utf8')).publica.find(p => p.aba === 'CARTEIRA');
  return delta.map(d => d.aba === 'CARTEIRA' ? { aba: d.aba, r: d.r, c: d.c, antes: vp.aceita[1], depois: vp.depois } : d);
}

/** snapshot = {cells: [{aba, r, c, sheetId, value}]}, com a fórmula atual em inglês (valueRenderOption FORMULA). */
function prepararCelulas(snapshot, reverter = false) {
  const p = plano(), de = reverter ? 'depois' : 'antes', para = reverter ? 'antes' : 'depois';
  if (!snapshot || !Array.isArray(snapshot.cells) || snapshot.cells.length !== p.length) throw Error('Retrato atual obrigatório');
  return p.map(d => {
    const x = snapshot.cells.filter(x => x.aba === d.aba && x.r === d.r && x.c === d.c);
    if (x.length !== 1 || !Number.isInteger(x[0].sheetId)) throw Error('Alvo ausente: ' + d.aba + '!' + d.r + ',' + d.c);
    if (x[0].value !== d[de]) throw Error('Célula divergente: ' + d.aba + '!' + d.r + ',' + d.c);
    return { updateCells: { start: { sheetId: x[0].sheetId, rowIndex: d.r - 1, columnIndex: d.c - 1 }, rows: [{ values: [{ userEnteredValue: { formulaValue: d[para] } }] }], fields: 'userEnteredValue' } };
  });
}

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

/** Pura: o plano do molde API ([aba, r, c, antes, depois]) com o "depois" das duas caixas trocado. */
function trocarMolde(p, trocas, reverter = false) {
  let n = 0;
  const out = p.map(d => {
    const t = trocas.find(t => t.aba === d[0] && t.r === d[1] && t.c === d[2]);
    if (!t) return d;
    const de = reverter ? t.depois : t.antes, para = reverter ? t.antes : t.depois;
    if (d[4] === para) throw new Error('Molde API: ' + d[0] + ' ' + d[1] + ',' + d[2] + ' já trocado');
    if (d[4] !== de) throw new Error('Molde API: ' + d[0] + ' ' + d[1] + ',' + d[2] + ' divergente');
    n++; return [d[0], d[1], d[2], d[3], para];
  });
  if (n !== trocas.length) throw new Error('Molde API: ' + n + ' de ' + trocas.length + ' caixas');
  return out;
}

const RE_MOLDE = /var R53_MOLDE_API_ = ("[A-Za-z0-9+/=]+");/;
const trocasMolde = () => JSON.parse(fs.readFileSync(CAMINHO, 'utf8')).filter(d => d.aba === 'FICHA');

/** Node: o Codigo instalado com as três trocas (para os testes e para conferir uma cópia fria). */
function prepararCodigo(src, reverter = false) {
  const pares = JSON.parse(fs.readFileSync(CODIGO, 'utf8')).pares.map(([a, b]) => reverter ? [b, a] : [a, b]);
  let out = aplicar(src, pares, 'Versão pública');
  const m = out.match(RE_MOLDE);
  if (!m) throw Error('Molde API ausente');
  const p = trocarMolde(JSON.parse(zlib.gunzipSync(Buffer.from(JSON.parse(m[1]), 'base64')).toString('utf8')), trocasMolde(), reverter);
  out = out.replace(RE_MOLDE, () => 'var R53_MOLDE_API_ = ' + JSON.stringify(zlib.gzipSync(Buffer.from(JSON.stringify(p), 'utf8'), { level: 9 }).toString('base64')) + ';');
  return out;
}

function trecho(reverter = false) {
  const pares = JSON.parse(fs.readFileSync(CODIGO, 'utf8')).pares.map(([a, b]) => reverter ? [b, a] : [a, b]);
  return 'await (async () => { try {\n' +
    'const pares = ' + JSON.stringify(pares) + ', trocas = ' + JSON.stringify(trocasMolde()) + ';\n' +
    'const aplicar = ' + aplicar.toString() + ';\n' +
    'const trocarMolde = ' + trocarMolde.toString() + ';\n' +
    'const b64 = { de: s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), para: u => btoa(Array.from(u, c => String.fromCharCode(c)).join("")) };\n' +
    'const abrir = async s => JSON.parse(await new Response(new Blob([b64.de(s)]).stream().pipeThrough(new DecompressionStream("gzip"))).text());\n' +
    'const fechar = async o => b64.para(new Uint8Array(await new Response(new Blob([JSON.stringify(o)]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer()));\n' +
    'const sha = async t => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))].map(b => b.toString(16).padStart(2, "0")).join("");\n' +
    'const cod = monaco.editor.getModels().filter(x => x.getValue().indexOf("var R53_VERSAO_PUBLICA_ = ") >= 0);\n' +
    'if (cod.length !== 1) throw new Error("R53_VERSAO_PUBLICA_ encontrado em " + cod.length + " arquivo(s)");\n' +
    'const antes = cod[0].getValue();\n' +
    'let texto = aplicar(antes, pares, "Versão pública");\n' +
    'const re = ' + RE_MOLDE.toString() + ', m = texto.match(re);\n' +
    'if (!m) throw new Error("Molde API ausente");\n' +
    'const p = trocarMolde(await abrir(JSON.parse(m[1])), trocas, ' + reverter + ');\n' +
    'const novo = "var R53_MOLDE_API_ = " + JSON.stringify(await fechar(p)) + ";";\n' +
    'texto = texto.replace(re, () => novo);\n' +
    'window.__penteFinalOficiaisAntes = antes;\n' +
    'cod[0].setValue(texto);\n' +
    'return JSON.stringify({ antes: (await sha(antes)).slice(0, 12), depois: (await sha(cod[0].getValue())).slice(0, 12), pares: pares.length, molde: trocas.length });\n' +
    '} catch (err) { return "ERRO: " + err.message; } })()';
}

/** Os pares do Codigo instalado: a linha do R53_VERSAO_PUBLICA_ e a conferência, de antes e de agora. */
function gerarCodigo(antes, agora) {
  const linha = s => s.match(/^var R53_VERSAO_PUBLICA_ = .*;$/m)[0];
  const conf = s => s.match(/^( *\/\/ 28\/11\/2026 \(L\.4\).*\n)?.*if\(!rows\|\|rows\.length!==1\|\|\[p\.antes,p\.depois\].*$/m)[0];
  const publica = JSON.parse(linha(agora).slice('var R53_VERSAO_PUBLICA_ = '.length, -1));
  return { pares: [[linha(antes), linha(agora)], [conf(antes), conf(agora)]], publica };
}

if (require.main === module) {
  const a = process.argv.slice(2);
  if (a[0] === '--codigo') {
    const r = gerarCodigo(fs.readFileSync(a[1], 'utf8'), fs.readFileSync(path.join(__dirname, '../../apps-script/Codigo.gs'), 'utf8'));
    fs.writeFileSync(CODIGO, JSON.stringify(r, null, 1) + '\n');
    console.log(JSON.stringify({ pares: r.pares.length }));
  } else if (a.length === 2) {
    const { ler } = require('../testes/expansao_domada_modelo');
    const r = comparar(ler(a[0]), ler(a[1]));
    fs.writeFileSync(CAMINHO, JSON.stringify(r.delta, null, 2) + '\n');
    console.log(JSON.stringify({ abas: r.abas, posicoes: r.posicoes, alteracoes: r.delta.length }));
  } else process.stdout.write(trecho(a.includes('--reverter')) + '\n');
}
module.exports = { CAMINHO, CODIGO, explicar, comparar, reverterModelo, plano, prepararCelulas, aplicar, trocarMolde, prepararCodigo, trecho, gerarCodigo };
