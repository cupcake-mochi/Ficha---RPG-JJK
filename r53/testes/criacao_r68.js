'use strict';
// preparar_criacao_r68.js: a migração do shikigami de criação do R66 para o R68 nas oficiais (28/11/2026).
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib'), vm = require('node:vm');
const p = require('../diagnostico-android/preparar_criacao_r68');
const D = path.join(__dirname, '../diagnostico-android');
const ler = f => JSON.parse(fs.readFileSync(path.join(D, f), 'utf8'));
const kv = d => d.aba + '!' + d.r + ':' + d.c, kn = d => d.aba + '!' + d.a1;
let n = 0; const t = f => { f(); n++; };
const m = p.migracao();

// 1. O "depois" é o final da cadeia atual; o "antes" é outro texto, com a regra do R66.
const novoV = p.final(p.VALORES.map(([f]) => ler(f)), kv), novoN = p.final(p.NOTAS.map(([f]) => ler(f)), kn);
t(() => assert.deepEqual([m.valores.length, m.notas.length], [37, 3]));
for (const d of m.valores) { assert.equal(d.depois, novoV.get(kv(d)).depois, kv(d)); assert.notEqual(d.antes, d.depois); n++; }
for (const d of m.notas) {
  assert.equal(d.depois, novoN.get(kn(d)).depois, kn(d));
  assert.ok(!/último nível da Classe/.test(d.antes) && /último nível da Classe|sobe c/.test(d.depois), kn(d)); n++;
}
t(() => assert.ok(m.valores.filter(d => d.c === 171).every(d => !d.antes.includes('AND($FN') && d.depois.includes('AND($FN'))));

// 2. Os dados de restauração: R66 → R68 e volta, recusa a segunda vez e o divergente.
const camadas = { r53CriacaoCarga_: ['criacao_nivel_fixo_plano.json', 'criacao_nivel_fixo_notas.json'], r53NivelCarga_: ['nivel_obtido_valores.json', 'nivel_obtido_notas.json'] };
const instalado = {}, atual = {};
for (const [nome, [fv, fn]] of Object.entries(camadas)) {
  const x = m.dados[nome], av = new Map(x.valores.map(d => [kv(d), d.antes])), an = new Map(x.notas.map(d => [kn(d), d.antes]));
  atual[nome] = { valores: ler(fv), notas: ler(fn), suporte: [{ aba: 'DADOS_INVOC', r: 1, c: 1, depois: 'fica' }] };
  instalado[nome] = { valores: ler(fv).map(d => av.has(kv(d)) ? { ...d, depois: av.get(kv(d)) } : d),
    notas: ler(fn).map(d => an.has(kn(d)) ? { ...d, depois: an.get(kn(d)) } : d), suporte: atual[nome].suporte };
  const ida = p.transformarDados(instalado[nome], x);
  t(() => assert.deepEqual(ida.dados, atual[nome]));
  t(() => assert.equal(ida.trocados, x.valores.length + x.notas.length));
  t(() => assert.deepEqual(p.transformarDados(atual[nome], x, true).dados, instalado[nome]));
  t(() => assert.throws(() => p.transformarDados(atual[nome], x), /já migrado/));
  const ruim = JSON.parse(JSON.stringify(instalado[nome])); ruim.valores.find(d => av.has(kv(d))).depois = '=outra()';
  t(() => assert.throws(() => p.transformarDados(ruim, x), /divergente/));
}

// 3. O Codigo: troca só os dois blocos de dados, nas duas direções.
const bloco = (nome, dados) => { const gz = zlib.gzipSync(JSON.stringify(dados)); gz[9] = 3;
  return 'function ' + nome + '(){if(!X)X=JSON.parse(Utilities.ungzip(Utilities.newBlob(Utilities.base64Decode(' + JSON.stringify(gz.toString('base64')) + "),'application/gzip')).getDataAsString('UTF-8'));return X;}"; };
const codigo = d => '// antes\nvar X;\n' + bloco('r53CriacaoCarga_', d.r53CriacaoCarga_) + '\nfunction meio(){return 1;}\n' + bloco('r53NivelCarga_', d.r53NivelCarga_) + '\n// fim\n';
const abre = (src, nome) => JSON.parse(zlib.gunzipSync(Buffer.from(JSON.parse(src.match(new RegExp('function ' + nome + '\\(\\)\\{[^\\n]*?base64Decode\\(("[^"]+")'))[1]), 'base64')).toString());
const velho = codigo(instalado), r = p.prepararCodigo(velho);
t(() => assert.equal(r.trocados, 13 + 3 + 24 + 2));
for (const nome of Object.keys(camadas)) t(() => assert.deepEqual(abre(r.codigo, nome), atual[nome]));
t(() => assert.equal(r.codigo.replace(/"[A-Za-z0-9+/=]{40,}"/g, '""'), velho.replace(/"[A-Za-z0-9+/=]{40,}"/g, '""')));
t(() => assert.throws(() => p.prepararCodigo(r.codigo), /já migrado/));
const volta = p.prepararCodigo(r.codigo, true);
for (const nome of Object.keys(camadas)) t(() => assert.deepEqual(abre(volta.codigo, nome), instalado[nome]));
t(() => assert.throws(() => p.prepararCodigo('function r53CriacaoCarga_(){}'), /ausente/));

// 4. As células e as notas pela API: só do R66 exato, e o caminho de volta.
const snap = k => ({ locale: 'pt_BR', cells: m.valores.map(d => ({ aba: d.aba, r: d.r, c: d.c, sheetId: 7, value: d[k] })) });
const pedidos = p.prepararCelulas(snap('antes'));
t(() => assert.equal(pedidos.length, 37));
t(() => assert.deepEqual(pedidos.map(x => Object.values(x.updateCells.rows[0].values[0].userEnteredValue)[0]), m.valores.map(d => d.depois)));
t(() => assert.equal(p.prepararCelulas(snap('depois'), true).length, 37));
t(() => assert.throws(() => p.prepararCelulas(snap('depois')), /divergente/));
t(() => assert.throws(() => p.prepararCelulas({ locale: 'pt_BR', cells: snap('antes').cells.slice(1) }), /obrigatório/));
const notas = k => m.notas.map(d => ({ aba: d.aba, a1: d.a1, sheetId: 3, note: d[k] }));
t(() => assert.deepEqual(p.prepararNotas(notas('antes')).map(x => x.updateCells.rows[0].values[0].note), m.notas.map(d => d.depois)));
t(() => assert.equal(p.prepararNotas(notas('depois'), true).length, 3));
t(() => assert.throws(() => p.prepararNotas(notas('depois')), /divergente/));
const i46 = p.prepararNotas(notas('antes')).find((x, i) => m.notas[i].a1 === 'I46');
t(() => assert.deepEqual([i46.updateCells.start.rowIndex, i46.updateCells.start.columnIndex], [45, 8]));

// 5. O trecho do console é JavaScript válido nas duas direções.
for (const rev of [false, true]) t(() => new vm.Script('(async () => { return ' + p.trecho(rev) + '; })'));

// 6. O trecho de verdade, com um editor falso (o Node tem as mesmas DecompressionStream e crypto.subtle do Chrome).
(async () => {
  const roda = async (texto, rev) => {
    const modelo = { v: texto, getValue() { return this.v; }, setValue(x) { this.v = x; } };
    const ctx = { monaco: { editor: { getModels: () => [{ getValue: () => 'outro' }, modelo] } }, window: {} };
    const saida = await vm.runInNewContext('(async () => { return ' + p.trecho(rev) + '; })()',
      Object.assign(ctx, { Blob, Response, DecompressionStream, CompressionStream, TextEncoder, crypto, atob, btoa, Uint8Array, JSON, RegExp, Object, Array, String }));
    return { saida, modelo, ctx };
  };
  const ida = await roda(velho, false);
  assert.ok(!String(ida.saida).startsWith('ERRO'), ida.saida); n++;
  assert.equal(JSON.parse(ida.saida).trocados, 42); n++;
  for (const nome of Object.keys(camadas)) { assert.deepEqual(abre(ida.modelo.v, nome), atual[nome]); n++; }
  assert.equal(ida.ctx.window.__criacaoR68Antes, velho); n++;
  assert.match(String((await roda(ida.modelo.v, false)).saida), /^ERRO: .*já migrado/); n++;
  const volta2 = await roda(ida.modelo.v, true);
  for (const nome of Object.keys(camadas)) { assert.deepEqual(abre(volta2.modelo.v, nome), instalado[nome]); n++; }
  console.log(JSON.stringify({ resultado: 'OK', verificacoes: n, celulas: m.valores.length, notas: m.notas.length }));
})().catch(e => { console.error(e); process.exit(1); });
