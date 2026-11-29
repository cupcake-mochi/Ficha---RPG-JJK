'use strict';
// 26/11/2026 (etapa 3 da versão rápida): o cartão de preencher do personagem, sem Google. Confere nas fontes geradas:
// o personagem fora da montagem R53; a conta leve dos 36 feitiços e das 3 Liberações (pontos, PE pela regra de
// conjuração, resolve, limite de Melhorias); as caixinhas Inescapável e Certeiro; os menus de ação e de alcance; e a
// Técnica Máxima completa (R67: dano, cura, PV temporários e SEM DANO, com a Forma e a base da função tiradas dos
// dados-base). Substitui os testes da montagem antiga, aposentados nesta etapa.
const assert = require('node:assert/strict');
const vm = require('node:vm');

const c = {};
vm.runInNewContext(require('../../medidas/carregar-ficha').fontes(), c);
const aba = n => c.ABAS.find(a => a.nome === n);
const FA = aba('FICHA AMALDIÇOADA'), AM = aba('DADOS_AM');
const col = s => [...s].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0);
const rc = a1 => { const m = /^([A-Z]+)(\d+)$/.exec(a1); return [+m[2], col(m[1])]; };
const valor = (a, a1) => { const [r, k] = rc(a1); const v = a.vals.find(x => x[0] === r && x[1] === k); return v ? v[2] : undefined; };
const cab = {};
for (const v of AM.vals) if (v[0] === 1 && v[2]) cab[v[2]] = v[1];
// A DADOS_AM grava a fórmula só na 1ª linha do bloco e o `abaixo` ([r1, c1, r2, c2]) copia pra baixo, como o Google faz
// ao colar: o número da linha sem `$` anda junto. Aqui a cópia é refeita do mesmo jeito.
const desce = (f, d) => String(f).replace(/('[^']*'!|[A-Za-z_]+!)?(\$?)([A-Z]{1,3})(\$?)(\d+)\b/g,
  (m, aba, sc, l, sr, n) => (aba || '') + sc + l + sr + (sr ? n : String(+n + d)));
const am = (k, r) => {
  const k2 = cab[k], v = AM.vals.find(x => x[0] === r && x[1] === k2);
  if (v) return String(v[2]);
  const b = (AM.abaixo || []).find(([r1, c1, r2, c2]) => r1 < r && r <= r2 && c1 <= k2 && k2 <= c2);
  const topo = b && AM.vals.find(x => x[0] === b[0] && x[1] === k2);
  return topo ? desce(topo[2], r - b[0]) : '';
};
const naFicha = f => { const m = /'FICHA AMALDIÇOADA'!\$([A-Z]+)\$(\d+)/.exec(f); return m && m[1] + m[2]; };
const menus = new Map();
for (const [onde, f] of FA.dv) for (const parte of String(onde).split(' ')) menus.set(parte.split(':')[0], f);
const caixinha = a1 => { const [r, k] = rc(a1); return FA.caixas.some(([cc, rr, q]) => cc === k && rr <= r && r < rr + q); };
let n = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); n++; };

// 1. o personagem saiu da montagem (etapa 3), e as invocações também (etapa 4): o editor R53 ficou vazio
ok(Array.from(c.R53_EDITOR_.contextos, g => g.id).every(id => id.startsWith('entidade.')), 'sobrou cartão do personagem no editor R53');
ok(c.R53_EDITOR_.contextos.length === 0, 'o editor R53 devia estar vazio');

// 2. a conta leve: linha 2 a 37 são os feitiços, 38 a 40 as Liberações
for (let r = 2; r <= 40; r++) {
  ok(naFicha(am('nome', r)), 'o nome não lê o cartão, linha ' + r);
  ok(am('d', r).includes('MAX(0,'), 'os pontos, linha ' + r);
  ok(am('pe', r).includes('LET(estagio'), 'o PE não segue a regra de conjuração, linha ' + r);
  ok(am('resolve', r).includes('"Automático"') && am('resolve', r).includes('"TR para metade"'), 'o resolve, linha ' + r);
  ok(am('ampliar', r).includes('Melhorias: ') && am('ampliar', r).includes('Restrições: '), 'o limite, linha ' + r);
  ok(am('conta', r).includes(' pontos') && am('conta', r).includes('teto '), 'a conta escrita, linha ' + r);
  for (const k of ['lg', 'mr']) {
    const a1 = naFicha(am(k, r));
    ok(a1 && valor(FA, a1) === false && caixinha(a1), 'a caixinha ' + k + ' da linha ' + r + ' (' + a1 + ')');
  }
  const acao = naFicha(am('acao', r)), alcance = naFicha(am('alcance', r));
  ok(/^"Padrão,Bônus,Reação,Rodada inteira,/.test(menus.get(acao) || ''), 'o menu da ação em ' + acao);
  // Etapa 5 da versão rápida (26/11/2026): a DADOS_FORMAS perdeu as colunas das Formas custom e a escada de alcance
  // andou de GH para CW. O monta.py acha a escada pelo cabeçalho (escada_alcance.0); aqui só muda o endereço esperado.
  ok(menus.get(alcance) === "'DADOS_FORMAS'!$CW$2:$CW$7", 'o menu do alcance em ' + alcance);
  ok(am('alcance', r).includes('$GX' + r + ','), 'em branco, o alcance não cai no alcance base, linha ' + r);
  // 26/11/2026: o peso da peça vem de um menu, e o preço (ou a devolução) sai da tabela da Classe; o nome é livre
  for (let i = 1; i <= 4; i++) {
    const f = am('k' + i, r), a1 = naFicha(f);
    ok(menus.get(a1) === '"Leve,Média,Pesada,Leve · Livre,Média · Livre,Pesada · Livre"', 'o menu de peso da Melhoria ' + i + ', linha ' + r);
    ok(/IF\('FICHA AMALDIÇOADA'!\$[A-Z]+\$\d+="Pesada · Livre",INDEX\(/.test(f), 'o preço da Melhoria ' + i + ' não sai da tabela, linha ' + r);
  }
  for (let i = 1; i <= 2; i++) {
    const f = am('c' + i, r);
    ok(menus.get(naFicha(f)) === '"Leve,Média"', 'o menu de peso da Restrição ' + i + ', linha ' + r);
    ok(f.includes('="Leve",ROUNDUP(') && f.includes('="Média",'), 'a devolução da Restrição ' + i + ', linha ' + r);
  }
  ok(!/(Melhoria|Restrição) não cadastrada/.test(am('erros', r)), 'o nome da peça ainda é conferido no catálogo, linha ' + r);
  // 28/11/2026 (revisão da rodada 3): cura e PV temporário exigem Amparo (R68); com a Fechada, a função vira erro
  ok(am('erros', r).includes('VLOOKUP("Amparo",') && am('erros', r).includes('" pede Amparo"'), 'a função não confere o Amparo, linha ' + r);
}
ok(am('erros', 38).includes('"Liberação Máxima não serve para cura nem PV temporário"'), 'o erro da Liberação não fala do PV temporário');
// a Liberação começa em Rodada inteira; o feitiço, em Padrão
ok(valor(FA, naFicha(am('acao', 2))) === 'Padrão', 'a ação do feitiço 1');
ok(valor(FA, naFicha(am('acao', 38))) === 'Rodada inteira', 'a ação da Liberação 1');
ok(am('pe', 38).includes('4.5'), 'o PE da Liberação é 4,5 × Classe');

// 3. a Técnica Máxima completa
const calc = {};
for (const v of AM.vals) if (v[1] === cab['caixa calculada'] && v[0] > 1) {
  const f = AM.vals.find(x => x[0] === v[0] && x[1] === cab['o que a caixa mostra']);
  calc[v[2]] = f ? String(f[2]) : '';
}
const rotulos = {};
// "DANO" também é cabeçalho de outros cartões (linhas 322 e 565): vale só o rótulo com caixinha logo embaixo.
const letraDe = k => String.fromCharCode(64 + k);
for (const v of FA.vals) if (['DANO', 'CURA', 'PV TEMP.', 'SEM DANO'].includes(v[2]) && v[0] > 300 &&
  caixinha(letraDe(v[1]) + (v[0] + 1))) rotulos[v[2]] = v;
ok(Object.keys(rotulos).length === 4, 'o cartão da Máxima sem as quatro funções');
for (const [rot, [r, k]] of Object.entries(rotulos)) {
  const letra = String.fromCharCode(64 + k), caixa = letra + (r + 1), mostra = letra + (r + 2);
  ok(valor(FA, caixa) === false && caixinha(caixa), 'a caixinha ' + rot + ' em ' + caixa);
  const f = calc[mostra] || '';
  ok(f.includes("'FICHA AMALDIÇOADA'!$" + letra + '$' + (r + 1)), rot + ': o valor não lê a caixinha (' + mostra + ')');
  if (rot !== 'SEM DANO') {
    ok(f.includes('CEILING(1.5*') && f.includes('="Área"'), rot + ': a Forma e a base não saem dos dados-base');
  }
}
ok((calc[String.fromCharCode(64 + rotulos.DANO[1]) + (rotulos.DANO[0] + 2)] || '').includes('Toca a Alma'), 'o dano não confere Toca a Alma');
ok((calc[String.fromCharCode(64 + rotulos['PV TEMP.'][1]) + (rotulos['PV TEMP.'][0] + 2)] || '').includes('3*MAX(0,'), 'o PV temporário é 3 por dado');
const montagem = Object.entries(calc).find(([, f]) => f.includes('marque uma função'));
ok(montagem, 'a montagem da Máxima não avisa quando falta ou sobra função');
// 28/11/2026: a cura e o PV temporário da Máxima exigem Amparo (R68, tabela "Dano, cura ou vida temporária")
const [cx_cura, cx_vt] = ['CURA', 'PV TEMP.'].map(k => "'FICHA AMALDIÇOADA'!$" + letraDe(rotulos[k][1]) + '$' + (rotulos[k][0] + 1));
ok(montagem && montagem[1].includes('VLOOKUP("Amparo",') && montagem[1].includes('" · pede Amparo"') &&
   montagem[1].includes('OR(' + cx_cura + '=TRUE,' + cx_vt + '=TRUE)'), 'a montagem da Máxima não confere o Amparo na cura e no PV temporário');

// 28/11/2026 (1.5 no bot): o voto do iniciante sai na ANALISE, na última linha, lendo a caixinha certa. A chave entra
// depois do deslocamento das linhas da FICHA AMALDIÇOADA: um endereço velho cairia 13 linhas acima
const AN = aba('ANALISE');
const anRow = AN && Math.max(...AN.vals.filter(v => v[1] === 1 && v[2]).map(v => v[0]));
ok(AN && valor(AN, 'A' + anRow) === 'aptidao.voto_iniciante', 'a última chave da ANALISE não é o voto do iniciante');
const votoA1 = /^=N\('FICHA AMALDIÇOADA'!\$([A-Z]+)\$(\d+)\)&""$/.exec(String(valor(AN, 'B' + anRow)));
ok(votoA1 && caixinha(votoA1[1] + votoA1[2]) && valor(FA, votoA1[1] + votoA1[2]) === false, 'o voto da ANALISE não lê uma caixinha');
ok(votoA1 && FA.vals.some(v => v[0] === +votoA1[2] && v[1] < col(votoA1[1]) && /VOTO DO INICIANTE/.test(String(v[2]))),
   'o voto da ANALISE não lê a caixinha do voto do iniciante');
console.log(JSON.stringify({resultado: 'OK', verificacoes: n}));
