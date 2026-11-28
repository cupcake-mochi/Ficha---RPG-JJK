'use strict';
// preparar_pente_final_oficiais.js: 1.6 (texto no atributo) e L.4 (nome só com espaços) nas caixas presas às oficiais.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib'), vm = require('node:vm');
const p = require('../diagnostico-android/preparar_pente_final_oficiais');
const molde = require('../diagnostico-android/preparar_molde_api');
const { ler } = require('./expansao_domada_modelo');
const D = path.join(__dirname, '../diagnostico-android');
let n = 0; const t = f => { f(); n++; };
const delta = JSON.parse(fs.readFileSync(p.CAMINHO, 'utf8')), cod = JSON.parse(fs.readFileSync(p.CODIGO, 'utf8'));
const k = d => d.aba + '!' + d.r + ':' + d.c;

// 1. O delta: três caixas, cada uma explicada pela troca e nada mais.
t(() => assert.deepEqual(delta.map(k).sort(), ['CARTEIRA!2:34', 'FICHA!14:37', 'FICHA!15:26']));
for (const d of delta) { assert.equal(p.explicar(d.aba, d.r + ':' + d.c, d.antes), d.depois, k(d)); n++; }
t(() => assert.equal(p.explicar('FICHA', '15:26', '=1'), undefined));
t(() => assert.equal(p.explicar('FICHA', '1:1', delta[0].antes), undefined));
const pontos = delta.filter(d => d.aba === 'FICHA');
for (const d of pontos) {
  t(() => assert.equal(d.depois.split('"Ponto em texto: escreva o número"').length, 2));
  t(() => assert.equal(d.depois.split('ISERROR(VALUE(').length, 6));
}
// O "antes" das duas caixas da FICHA é o fim do #98 (pontos_ficha), que as oficiais têm.
const p98 = JSON.parse(fs.readFileSync(path.join(D, 'pontos_ficha_delta.json'), 'utf8'));
for (const d of pontos) { assert.equal(d.antes, p98.find(x => x.aba === d.aba && x.r === d.r && x.c === d.c).depois, k(d)); n++; }

// 2. O gerador escreve o "depois"; a camada desfeita devolve o "antes" e recusa a segunda vez.
const gerado = ler(path.join(__dirname, '../../apps-script'));
for (const d of delta) { assert.equal(gerado.find(a => a.nome === d.aba).vals.find(v => v[0] === d.r && v[1] === d.c)[2], d.depois, k(d)); n++; }
p.reverterModelo(gerado);
for (const d of delta) { assert.equal(gerado.find(a => a.nome === d.aba).vals.find(v => v[0] === d.r && v[1] === d.c)[2], d.antes, k(d)); n++; }
t(() => assert.throws(() => p.reverterModelo(gerado), /divergente/));

// 3. As células das oficiais: a AH2 parte do "depois" da versão pública antiga.
const plano = p.plano(), vp = cod.publica.find(x => x.aba === 'CARTEIRA');
t(() => assert.equal(plano.find(d => d.aba === 'CARTEIRA').antes, vp.aceita[1]));
t(() => assert.ok(vp.aceita[1].includes('"1.0"') && !vp.aceita[1].includes('TRIM')));
t(() => assert.ok(vp.depois.includes('"1.0"') && vp.depois.includes('TRIM(FICHA!$AB$2)')));
const snap = q => ({ cells: plano.map(d => ({ aba: d.aba, r: d.r, c: d.c, sheetId: 9, value: d[q] })) });
const pedidos = p.prepararCelulas(snap('antes'));
t(() => assert.deepEqual(pedidos.map(x => x.updateCells.rows[0].values[0].userEnteredValue.formulaValue), plano.map(d => d.depois)));
t(() => assert.equal(p.prepararCelulas(snap('depois'), true).length, 3));
t(() => assert.throws(() => p.prepararCelulas(snap('depois')), /divergente/));
t(() => assert.throws(() => p.prepararCelulas({ cells: [] }), /obrigatório/));

// 4. O Codigo instalado: a versão pública e os dados do molde API, nas duas direções.
const planoVelho = molde.plano().map(d => { const x = pontos.find(x => x.aba === d[0] && x.r === d[1] && x.c === d[2]); return x ? [d[0], d[1], d[2], d[3], x.antes] : d; });
const instalado = '// Codigo\n' + cod.pares[0][0] + '\nfunction r53AjustarVersaoPublica_(abas) {\n var plano=R53_VERSAO_PUBLICA_.map(function(p){\n' +
  cod.pares[1][0] + '\n });\n}\n' + molde.runtime(planoVelho);
const abrir = s => JSON.parse(zlib.gunzipSync(Buffer.from(JSON.parse(s.match(/var R53_MOLDE_API_ = ("[^"]+");/)[1]), 'base64')).toString());
const pronto = p.prepararCodigo(instalado);
t(() => assert.ok(pronto.includes(cod.pares[0][1]) && pronto.includes(cod.pares[1][1].split('\n').join('\n'))));
t(() => assert.deepEqual(abrir(pronto), molde.plano()));
t(() => assert.throws(() => p.prepararCodigo(pronto), /encontrado 0 vez/));
const volta = p.prepararCodigo(pronto, true);
t(() => assert.deepEqual(abrir(volta), planoVelho));
t(() => assert.equal(volta.replace(/var R53_MOLDE_API_ = "[^"]+";/, ''), instalado.replace(/var R53_MOLDE_API_ = "[^"]+";/, '')));
// O R53_VERSAO_PUBLICA_ novo roda e aceita o módulo antigo das oficiais.
const ctx = vm.createContext({}); vm.runInContext(fs.readFileSync(path.join(D, 'versao_publica.gs'), 'utf8'), ctx);
t(() => assert.deepEqual(JSON.parse(JSON.stringify(ctx.R53_VERSAO_PUBLICA_)), cod.publica));
t(() => assert.equal(fs.readFileSync(path.join(__dirname, '../../apps-script/Codigo.gs'), 'utf8').split(cod.pares[0][1]).length, 2));

// 5. O trecho do console, de verdade, com um editor falso.
(async () => {
  const roda = async (texto, rev) => {
    const modelo = { v: texto, getValue() { return this.v; }, setValue(x) { this.v = x; } };
    const c = { monaco: { editor: { getModels: () => [{ getValue: () => 'outro' }, modelo] } }, window: {} };
    const saida = await vm.runInNewContext('(async () => { return ' + p.trecho(rev) + '; })()',
      Object.assign(c, { Blob, Response, DecompressionStream, CompressionStream, TextEncoder, crypto, atob, btoa, Uint8Array, JSON, RegExp, Object, Array, String, Error }));
    return { saida: String(saida), modelo, c };
  };
  const ida = await roda(instalado, false);
  assert.ok(!ida.saida.startsWith('ERRO'), ida.saida); n++;
  assert.equal(ida.modelo.v.replace(/var R53_MOLDE_API_ = "[^"]+";/, ''), pronto.replace(/var R53_MOLDE_API_ = "[^"]+";/, '')); n++;
  assert.deepEqual(abrir(ida.modelo.v), molde.plano()); n++;
  assert.equal(ida.c.window.__penteFinalOficiaisAntes, instalado); n++;
  assert.match((await roda(ida.modelo.v, false)).saida, /^ERRO:/); n++;
  const de = await roda(ida.modelo.v, true);
  assert.deepEqual(abrir(de.modelo.v), planoVelho); n++;
  console.log(JSON.stringify({ resultado: 'OK', verificacoes: n, caixas: delta.length }));
})().catch(e => { console.error(e); process.exit(1); });
