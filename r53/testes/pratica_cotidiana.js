'use strict';
// 26/11/2026 (etapa 4 da versão rápida): nenhuma linha tem mais montagem na DADOS_R53 (as invocações também saíram)
const fs=require('node:fs'),vm=require('node:vm'),z=require('node:zlib'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const p=require('../diagnostico-android/preparar_pratica_cotidiana'),rt=require('../pratica_cotidiana_runtime'),{formulaLocal}=require('../diagnostico-android/preparar_pilha_5156');
let checks=0;const t=f=>{f();checks++;},clone=x=>JSON.parse(JSON.stringify(x));
const c={};vm.runInNewContext(require('../../medidas/carregar-ficha').fontes(),c);t(()=>assert.equal(c.SOBRAS_.length,0));
// 26/11/2026 (etapa 3 da versão rápida): os cartões do personagem, inclusive a Classe 0 6/7 da Prática (classe0.6 e
// classe0.7), viraram cartões de preencher e saíram do editor R53. Ficam só as 204 entidades das invocações. A parte
// que refazia o histórico dos cartões do personagem (reverterEditor + hash) foi aposentada; o cartão novo é conferido
// em cartao_preencher.js. O resto (dados da Prática, restauração em VM, atalho) continua valendo.
const editor=c.R53_EDITOR_;t(()=>assert.equal(editor.contextos.length,0));
t(()=>assert(Array.from(editor.contextos,g=>g.id).every(id=>id.startsWith('entidade.'))));
/* aposentado em 26/11/2026 (ver nota acima):
const conjuracao=require('../diagnostico-android/preparar_conjuracao_integridade');
const classeZero=require('../diagnostico-android/preparar_classe_zero');
const alcance=require('../diagnostico-android/preparar_alcance_cura');
const apoio=require('../diagnostico-android/preparar_alcance_beneficios');
const tempo=require('../diagnostico-android/preparar_tempo_feiticos');
const antesClasseZero=classeZero.reverterEditor(alcance.reverterEditor(apoio.reverterEditor(tempo.reverterEditor(editor))));
t(()=>assert.equal(crypto.createHash('sha256').update(JSON.stringify(conjuracao.reverterEditor(antesClasseZero).contextos.slice(0,249))).digest('hex'),'4c261bae634e99bb6834c1bae7b015a5a2907e1b3efa81a5436fe2c32d4f6c18'));
*/
const indexes=new Map(c.ABAS.map(a=>[a.nome,{spec:a,values:new Map(a.vals.map(v=>[v[0]+','+v[1],v]))}]));
const v=(aba,a1)=>{const m=/^([A-Z]+)(\d+)$/.exec(a1),col=[...m[1]].reduce((a,x)=>26*a+x.charCodeAt(0)-64,0),r=+m[2],spec=indexes.get(aba).spec,direct=indexes.get(aba).values.get(r+','+col);if(direct)return aba==='ANALISE'&&col===2&&direct[2]==="'0"?'0':direct[2];const block=(spec.abaixo||[]).find(b=>b[0]<r&&b[2]>=r&&b[1]<=col&&b[3]>=col);if(block){const src=indexes.get(aba).values.get(block[0]+','+col);if(src)return require('../../medidas/sheets-de-mentira').deslocaFormula(src[2],r-block[0]);}return null;};
const classeZero=require('../diagnostico-android/preparar_classe_zero');
const posterior = new Map(classeZero.plano.map(d => [d.aba+'!'+col(d.c)+d.r,d]));
const montagemAtual = new Map(require('../rajada_alvos').formulas(undefined,rt.colunasMontagem).map(d => [d.aba+'!'+col(d.c)+d.r,d.depois]));
// R67 (14/11/2026): a Técnica Máxima ganhou ramos novos, presos a BB (é Máxima), em sete colunas. As linhas
// 252 e 253 são cartões de Classe 0 (D fixo), então BB é sempre FALSE nelas: com BB falso, a fórmula nova tem de
// ser a mesma do plano congelado. Fora dessas 14 células, a comparação continua literal.
const R67_MAXIMA=new Set(['CV','DA','DB','DG','DH','DI','FH'].flatMap(c=>['DADOS_R53!'+c+'252','DADOS_R53!'+c+'253']));
const semMaxima=(f,r)=>{
 const alvo='IF(BB'+r+',';let out=String(f);
 for(let i=out.indexOf(alvo);i>=0;i=out.indexOf(alvo)){
  const args=[];let j=i+alvo.length,inicio=j,nivel=0,aspas=false;
  for(;j<out.length;j++){const ch=out[j];if(ch==='"'){aspas=!aspas;continue;}if(aspas)continue;
   if(ch==='(')nivel++;else if(ch===')'){if(!nivel){args.push(out.slice(inicio,j));break;}nivel--;}
   else if(ch===','&&!nivel){args.push(out.slice(inicio,j));inicio=j+1;}}
  if(args.length!==2)throw Error('IF(BB) malformado: '+f);
  out=out.slice(0,i)+args[1]+out.slice(j+1);
 }
 return p.norm(out.replace(new RegExp(',BB'+r+'(?=[,)])','g'),'').replace(/OR\((\$?[A-Z]{1,3}\$?\d+)\)/g,'$1'));
};
let r67Conferidas=0;
// Etapa 3: a Classe 0 6/7 da Prática virou cartão de preencher. As células que a montagem antiga escrevia nos dois
// cartões (FICHA AMALDIÇOADA 565–567), nas linhas deles na DADOS_R53 (252–253), nos blocos da MONTAGENS (9467–9541) e
// nas chaves da ANALISE pro bot (18410–18481) saem da comparação literal. A contagem fixa avisa se a área crescer.
const PRATICA_LEVE=[['FICHA AMALDIÇOADA',565,567],['DADOS_R53',252,253],['MONTAGENS',9467,9541],['ANALISE',18410,18481]];
const naPraticaLeve=x=>{const r=+x.a1.replace(/^[A-Z]+/,'');return PRATICA_LEVE.some(([a,r1,r2])=>a===x.aba&&r1<=r&&r<=r2);};
let leves=0,saiu=0;
// Etapa 4 (26/11/2026): a MONTAGENS e a DADOS_R53 saíram da ficha. As células do plano nelas (que vale para as oficiais,
// que ainda têm as duas abas) não têm onde ser conferidas no modelo novo; a contagem fixa avisa se o plano mudar.
const SAIU=new Set(['MONTAGENS','DADOS_R53','DADOS_R53_CATALOGO']);
for(const x of p.p.cells){
 if(SAIU.has(x.aba)){saiu++;continue;}
 if(naPraticaLeve(x)){leves++;continue;}
 const delta=posterior.get(x.aba+'!'+x.a1);
 if(delta)t(()=>assert.equal(delta.antes,x.depois));
 const esperado=montagemAtual.get(x.aba+'!'+x.a1)??delta?.depois??x.depois;
 if(R67_MAXIMA.has(x.aba+'!'+x.a1)&&p.norm(v(x.aba,x.a1))!==p.norm(esperado)){
  const r=x.a1.replace(/^[A-Z]+/,'');
  t(()=>assert.equal(v('DADOS_R53','D'+r),'Classe 0'));
  t(()=>assert.equal(semMaxima(v(x.aba,x.a1),r),semMaxima(esperado,r),x.aba+'!'+x.a1));
  r67Conferidas++;continue;
 }
 t(()=>assert.equal(p.norm(v(x.aba,x.a1)),p.norm(esperado),x.aba+'!'+x.a1));
}
t(()=>assert.equal(r67Conferidas,0));t(()=>assert.equal(leves,327));t(()=>assert.equal(saiu,512));
// Defeito plantado (aposentado na etapa 3: a linha 252 não tem mais a conta montada):
// t(()=>assert.notEqual(semMaxima(v('DADOS_R53','DG252').replace('(2*C252)','(3*C252)'),'252'),semMaxima(p.p.cells.find(x=>x.aba==='DADOS_R53'&&x.a1==='DG252').depois,'252')));
// Etapa 4: a DADOS_R53 (com o r53.editor.gid da A251) saiu da ficha
for(const n of SAIU)t(()=>assert(!indexes.has(n),n+' devia ter saído da ficha'));
for(const g of editor.contextos.slice(249)){
 t(()=>assert.deepEqual(Object.keys(g.formulas).sort(),[g.cel.dano,g.cel.alcance].sort()));
 for(const [pos,formula]of Object.entries(g.formulas))t(()=>assert.equal(p.norm(v(g.aba,pos)),p.norm(formula)));
 t(()=>assert(v('MONTAGENS','A'+g.editor).startsWith('="'+g.id+' · "&')));
}
// Aposentado na etapa 3 (classe0.6 e classe0.7 saíram do editor):
// t(()=>assert.deepEqual(Array.from(editor.contextos.slice(249),g=>[g.id,g.linha,g.editor,g.cel.nome]),[['classe0.6',252,9467,'D566'],['classe0.7',253,9505,'D567']]));
t(()=>assert(v('DADOS_CUSTOM','B134').includes('$B$126')));t(()=>assert(v('DADOS_AM','HM10').endsWith('+DADOS_CUSTOM!$B$134')));
// Native preflight is read-only and refuses even a late occupied target.
for(const locale of ['pt_BR','en_US']){
 const by=new Map();for(const x of [...p.p.cells,...p.p.notes])by.set(x.aba+'!'+x.a1,{aba:x.aba,a1:x.a1,sheetId:['FICHA AMALDIÇOADA','DADOS_AM','DADOS_CUSTOM','MONTAGENS','DADOS_R53','ANALISE'].indexOf(x.aba),value:formulaLocal(p.p.cells.find(t=>t.aba===x.aba&&t.a1===x.a1)?.antes??null,locale),note:p.p.notes.find(t=>t.aba===x.aba&&t.a1===x.a1)?.antes??null});
 const s={locale,cells:[...by.values()]},before=clone(s);t(()=>assert.equal(p.planejar(s).requests.length,p.p.cells.length+p.p.notes.length));t(()=>assert.deepEqual(s,before));
 const occupied=clone(s);occupied.cells.at(-1).note='nota manual';t(()=>assert.throws(()=>p.planejar(occupied),/ocupado|divergente/));
 const dup=clone(s);dup.cells.push(clone(dup.cells[0]));t(()=>assert.throws(()=>p.planejar(dup),/duplicada/));
 const missing=clone(s);missing.cells.pop();t(()=>assert.throws(()=>p.planejar(missing),/ausente/));
}
t(()=>assert.throws(()=>p.prepararCodigo('base errada'),/PR69/));t(()=>assert.throws(()=>p.prepararEditor('base errada'),/divergente/));
/* Aposentado na etapa 3 (26/11/2026): conferia a atualização do atalho do ± com as áreas dos cartões classe0.6 e
   classe0.7, que saíram do editor R53. Era conferência do plano daquela PR, sem substituto aqui.
const atalho=fs.readFileSync('r53/atalho_livre.gs','utf8'),leve=require('../editor_lazy').preparar(fs.readFileSync('apps-script/EditorR53.gs','utf8'));
const extrair=(src,name)=>JSON.parse(src.split('var '+name+'=')[1].split(';\n')[0]);
const hashesAntes=extrair(atalho,'R53_LIVRE_HASHES_');
const atualizado=p.atualizarAtalho(atalho,leve);
t(()=>assert.deepEqual(extrair(atualizado,'R53_LIVRE_HASHES_'),[hashesAntes[0],leve.hash]));
const oldAreas=extrair(atalho,'R53_LIVRE_'),newAreas=extrair(atualizado,'R53_LIVRE_');
for(const [aba,areas] of Object.entries(oldAreas))t(()=>assert.deepEqual(newAreas[aba].slice(0,areas.length),areas));
const shortcut={PropertiesService:{getDocumentProperties:()=>({getProperty:()=>null})}};
vm.createContext(shortcut);
vm.runInContext('function r53Modulo_(){return '+JSON.stringify(hashesAntes[0])+';}\n'+leve.code+'\n'+atualizado,shortcut);
t(()=>assert.equal(shortcut.r53LivreValido_(),true));
const simples=(r,c)=>({range:{getRow:()=>r,getLastRow:()=>r,getColumn:()=>c,getLastColumn:()=>c,getSheet:()=>({getName:()=> 'FICHA AMALDIÇOADA'}),getA1Notation:()=>''}});
t(()=>assert.equal(shortcut.r53EdicaoLivre_(simples(561,1)),true));
t(()=>assert.equal(shortcut.r53EdicaoLivre_(simples(566,17)),false));
t(()=>assert.equal(shortcut.r53EdicaoLivre_(simples(567,6)),false));
*/
// The cold common path must neither ask for a sheet nor decompress the payload.
let loads=0,writes=[];const b={Utilities:{base64Decode:s=>Buffer.from(s,'base64'),newBlob:x=>x,ungzip:x=>{loads++;return{getDataAsString:()=>z.gunzipSync(x).toString()};}},SpreadsheetApp:{newRichTextValue:()=>({setText(x){this.x=x;return this;},build(){return{rich:this.x};}})},r53CargaFormulaNoIdioma_:formulaLocal};vm.createContext(b);vm.runInContext(rt.gerar(),b);
function event(name,r,c,rr=r,cc=c){return{range:{getRow:()=>r,getLastRow:()=>rr,getColumn:()=>c,getLastColumn:()=>cc,getSheet:()=>({getName:()=>name,getParent:()=>({getSpreadsheetLocale:()=> 'pt_BR'}),getRange:(r,c,h,w)=>({setValues:x=>writes.push({name,r,c,h,w,x,rich:false}),setFormula:x=>writes.push({name,r,c,h:1,w:1,x:[[x]],rich:false}),setRichTextValues:x=>writes.push({name,r,c,h,w,x,rich:true})})})}};}
// Etapa 3 (26/11/2026): os dois cartões de Classe 0 da Prática são de preencher, e as linhas do personagem na DADOS_R53
// (2 a 46, 252 e 253) ficaram só com a identificação. A restauração não escreve mais nelas; o resto continua igual.
for(const [r,c]of [[11,4],[566,4],[566,6],[566,17],[567,10]]){const e=event('FICHA AMALDIÇOADA',r,c);e.range.getSheet=()=>{throw Error('edição comum consultou a aba');};t(()=>assert.equal(b.r53PraticaRestaurar_(e),false));}t(()=>assert.equal(loads,0));
writes=[];t(()=>assert.equal(b.r53PraticaRestaurar_(event('FICHA AMALDIÇOADA',566,4,567,20)),false));t(()=>assert.equal(writes.length,0));
writes=[];t(()=>assert.equal(b.r53PraticaRestaurar_(event('FICHA AMALDIÇOADA',566,16)),false));t(()=>assert.equal(writes.length,0));
writes=[];t(()=>assert.equal(b.r53PraticaRestaurar_(event('FICHA AMALDIÇOADA',328,4,330,20)),true));
t(()=>assert.deepEqual(writes.map(w=>[w.r,w.c,w.h,w.w]),[[328,4,1,1],[329,4,1,1]]));
t(()=>assert.equal(writes[1].x[0][0],v('FICHA AMALDIÇOADA','D329')));
writes=[];t(()=>assert.equal(b.r53PraticaRestaurar_(event('FICHA AMALDIÇOADA',329,4)),true));
t(()=>assert.deepEqual(writes.map(w=>[w.r,w.c]),[[329,4]]));
writes=[];t(()=>assert.equal(b.r53PraticaRestaurar_(event('FICHA AMALDIÇOADA',327,4,330,20)),false));
writes=[];t(()=>assert.equal(b.r53PraticaRestaurar_(event('DADOS_CUSTOM',133,2,136,2)),false));
t(()=>assert.deepEqual(writes.map(w=>[w.r,w.c,w.h,w.w]),[[134,2,3,1]]));
for(const ev of [[251,1,252,3],[252,1,253,183],[41,181,45,183],[41,182],[2,160,3,161]]){
 writes=[];t(()=>assert.equal(b.r53PraticaRestaurar_(event('DADOS_R53',...ev)),false));t(()=>assert.equal(writes.length,0,'DADOS_R53 '+ev));
}
// Etapa 4: a DADOS_R53 inteira saiu (conferido acima)
const addr=rt.dados().find(x=>x[0]==='ANALISE'&&x[2]===3&&typeof x[3]==='string'&&x[3].startsWith("'"));writes=[];b.r53PraticaRestaurar_(event('ANALISE',addr[1],3));t(()=>assert.equal(writes[0].x[0][0].rich,"'"+addr[3]));
const zero=rt.dados().find(x=>x[0]==='ANALISE'&&x[2]===2&&x[3]==='0');writes=[];b.r53PraticaRestaurar_(event('ANALISE',zero[1],2));t(()=>assert.equal(writes[0].x[0][0].rich,"'0"));
// 28/11/2026 (pendência da rodada 3): as chaves r53.classe0.6/7 (ANALISE 18410 a 18481) não são repostas. A fórmula do
// plano cita a DADOS_R53, que saiu da ficha, e voltava como #REF!; na versão rápida a linha fica vazia (enxuta)
const r53Rest=rt.dados().filter(x=>x[0]==='ANALISE'&&x[1]>=18410&&x[1]<=18481);
t(()=>assert.equal(r53Rest.length,0,'o restaurador ainda repõe '+r53Rest.length+' células das chaves r53.classe0.6/7'));
t(()=>assert(!rt.dados().some(x=>typeof x[3]==='string'&&x[3].includes('DADOS_R53')),'o restaurador ainda escreve fórmula que cita a DADOS_R53'));
writes=[];t(()=>assert.equal(b.r53PraticaRestaurar_(event('ANALISE',18410,1,18481,4)),false));t(()=>assert.equal(writes.length,0,'a edição nas linhas r53 da ANALISE escreveu'));
// etapa 4: sem montagem, só o pacote da ANALISE é descompactado
t(()=>assert.equal(loads,1,"cargas: "+loads));t(()=>assert.equal(rt.gerar(),fs.readFileSync('apps-script/PraticaCotidiana.gs','utf8')));
// Optional full historical model comparison, using a private baseline without publishing it.
if(process.argv[2]){const old=JSON.parse(fs.readFileSync(process.argv[2]));for(const a of old){const cur=c.ABAS.find(b=>b.nome===a.nome),allowed=new Set(p.p.cells.filter(x=>x.aba===a.nome).map(x=>x.a1));for(const cell of a.vals){const a1=col(cell[1])+cell[0];if(!allowed.has(a1)&&!montagemAtual.has(a.nome+'!'+a1))t(()=>assert.equal(v(a.nome,a1),a.nome==='ANALISE'&&cell[1]===2&&cell[2]==="'0"?'0':cell[2],a.nome+'!'+a1));}}}
function col(n){let s='';for(;n;n=Math.floor((n-1)/26))s=String.fromCharCode(65+(n-1)%26)+s;return s;}
console.log(JSON.stringify({resultado:'OK',verificacoes:checks,contextosEntidades:editor.contextos.length,celulasLevesForaDaComparacao:leves,celulasDeAbasQueSairam:saiu,escopo:'estrutura, transporte e restauração em VM; Google separado'}));
