'use strict';
const fs=require('node:fs'),path=require('node:path'),z=require('node:zlib');
const root=path.resolve(__dirname,'..');
const rajadaAlvos=require('./rajada_alvos');
const colunasMontagem=[...rajadaAlvos.colunas,104].sort((a,b)=>a-b); // Inclui CZ, crédito total.
const GUARDA="  if (typeof r53PraticaRestaurar_ === 'function' && r53PraticaRestaurar_(e)) {\n    continuarPaleta_(inicio, null, false, e.range);\n    return;\n  }\n";
function dados(deltas=require('./diagnostico-android/classe_zero_plano.json'), tempo=[]){
 const p=require('./diagnostico-android/pratica_cotidiana_plano.json');
 const editor=JSON.parse(/^var R53_EDITOR_ = (\{[^\n]+\});/.exec(fs.readFileSync(path.join(root,'apps-script/EditorR53.gs'),'utf8'))[1]);
 const input=new Set(editor.contextos.slice(249).flatMap(g=>[g.cel.nome,...Object.values(g.entradas_diretas)]));
 const correcoes=new Map(deltas.map(d=>[JSON.stringify([d.aba,d.r,d.c]),d]));
 // 26/11/2026 (etapa 3 da versão rápida): as duas linhas de Classe 0 da Prática viraram cartão leve (a conta mora na
 // DADOS_AM, e a caixa só aponta para ela). A montagem R53 delas (FICHA AMALDIÇOADA 565 a 567 e DADOS_R53) não volta
 // mais; ficam os textos da seção e a conta das vagas (DADOS_CUSTOM e DADOS_AM)
 // 28/11/2026 (pendência da rodada 3): as chaves r53.classe0.6/7 da ANALISE também ficaram de fora. Na versão rápida
 // elas saem sempre em branco (a enxuta deixa a linha vazia), e a fórmula do plano cita a DADOS_R53, que saiu da ficha:
 // repostas, viravam #REF!. As zero.6/7 e as da origem continuam sendo repostas
 const r53Linhas=new Set(p.cells.filter(x=>x.aba==='ANALISE'&&/^A\d+$/.test(x.a1)&&String(x.depois).startsWith('r53.')).map(x=>+x.a1.slice(1)));
 const leve=x=>x.aba==='DADOS_R53'||(x.aba==='FICHA AMALDIÇOADA'&&/^[A-Z]+56[5-7]$/.test(x.a1))||
  (x.aba==='ANALISE'&&r53Linhas.has(+x.a1.replace(/^[A-Z]+/,'')));
 const valores = p.cells.filter(x=>x.aba!=='MONTAGENS'&&!leve(x)&&!(x.aba==='FICHA AMALDIÇOADA'&&(input.has(x.a1)||x.depois===null||x.depois===undefined))).map(x=>{
  const m=/^([A-Z]+)(\d+)$/.exec(x.a1),c=[...m[1]].reduce((a,v)=>26*a+v.charCodeAt(0)-64,0);
  const alvo=correcoes.get(JSON.stringify([x.aba,+m[2],c]));
  if(alvo&&alvo.antes!==x.depois)throw Error('Recuperação de Prática divergente: '+x.a1);
  let value=alvo?alvo.depois:x.depois;if(x.aba==='ANALISE'&&c===3&&typeof value==='string'){const lit=/^="((?:[^"]|"")*)"$/.exec(value);if(lit)value=lit[1].replace(/""/g,'"');}
  return [x.aba,+m[2],c,value];
 });
 const classeZero=deltas.filter(d=>d.aba==='DADOS_R53');
 return valores.concat([...classeZero,...tempo].map(d=>[d.aba,d.r,d.c,d.depois]));
}
const comprimir = data=>z.gzipSync(JSON.stringify(data),{mtime:0}).toString('base64');
function gerarMontagem(alvos){
 const grupos=new Map();
 for(const {r,c,depois} of alvos){
  // O vínculo absoluto com o aviso da mesma linha não segue referências relativas.
  const refs=new RegExp("(('DADOS_R53'!\\$FZ\\$)|(?<![\\w.])(\\$?[A-Z]{1,3}))"+r+"(?![\\w(])",'g');
  if(depois.includes('\x01'))throw Error('Marcador já presente na fórmula de montagem');
  const molde=depois.split(/("(?:[^"]|"")*")/).map((parte,i)=>
    i%2 ? parte : parte.replace(refs,'$1\x01')).join('');
  if(molde.replace(/\x01/g,String(r))!==depois)throw Error('Molde de montagem divergente');
  const chave=JSON.stringify([c,molde]);
  if(!grupos.has(chave))grupos.set(chave,[]);
  grupos.get(chave).push(r);
 }
 const moldes=[...grupos].map(([chave,linhas])=>[...JSON.parse(chave),linhas]);
 return `var R53_PRATICA_MONTAGEM_;
function r53PraticaMontagem_(){if(!R53_PRATICA_MONTAGEM_)R53_PRATICA_MONTAGEM_=JSON.parse(Utilities.ungzip(Utilities.newBlob(Utilities.base64Decode(${JSON.stringify(comprimir(moldes))}),'application/gzip')).getDataAsString('UTF-8'));return R53_PRATICA_MONTAGEM_;}
`;
}
function gerar(deltas, tempo=deltas===undefined?require('./diagnostico-android/tempo_feiticos_plano.json'):[], rajada=deltas===undefined&&tempo.length?rajadaAlvos.formulas(undefined,colunasMontagem,rajadaAlvos.linhas):[]){
 if(deltas===undefined&&rajada.length){
  const porCelula=new Map(rajada.map(d=>[d.r+':'+d.c,d]));
  for(const d of require('./diagnostico-android/repertorio_trilha_plano.json').filter(d=>d.aba==='DADOS_R53'))porCelula.set(d.r+':'+d.c,d);
  rajada=[...porCelula.values()];
 }
 deltas ??= require('./diagnostico-android/classe_zero_plano.json');
 // 26/11/2026 (etapa 3 da versão rápida): as linhas do personagem na DADOS_R53 (2 a 46, e a 252 e a 253 da Prática)
 // ficaram vazias, sem montagem. Só as das invocações continuam sendo repostas (as Liberações, 38 a 40, nem entram)
 const pessoal=r=>r<=46||r>=252;
 rajada=rajada.filter(d=>!pessoal(d.r));
 deltas=deltas.filter(d=>!(d.aba==='DADOS_R53'&&pessoal(d.r)));
 tempo=tempo.filter(d=>!(d.aba==='DADOS_R53'&&pessoal(d.r)));
 // 26/11/2026 (etapa 4): as invocações também viraram de preencher e a DADOS_R53 saiu da ficha. Os planos guardados
 // ainda anotam linhas dela (valem para as oficiais, que têm a aba); aqui nada dela é reposto
 rajada=rajada.filter(d=>d.aba!=='DADOS_R53');
 deltas=deltas.filter(d=>d.aba!=='DADOS_R53');
 tempo=tempo.filter(d=>d.aba!=='DADOS_R53');
 const efeitos=tempo.filter(d=>d.aba==='DADOS_R53');
 const classeZero=deltas.filter(d=>d.aba==='DADOS_R53');
 const payload=comprimir(dados(deltas,efeitos));
 const anterior=`toca(10,221,10,221)||toca(134,2,136,2)||toca(252,1,253,183)${classeZero.length?'||toca(41,181,45,183)':''}${efeitos.length?'||toca(2,160,37,160)':''}||toca(328,4,329,4)||toca(563,4,565,20)||toca(566,16,567,16)||toca(566,18,567,20)||toca(18410,1,18500,4)`;
 const montagem = [...new Set(rajada.map(d=>d.c))].map(c=>`toca(2,${c},253,${c})`).join('||');
 const dadosMontagem = rajada.length ? gerarMontagem(rajada) : '';
 const guarda = rajada.length
   ? `var anterior=${anterior};\n if(!anterior&&!(${montagem}))return false;`
   : `if(!(${anterior}))return false;`;
 return `// GERADO por r53/pratica_cotidiana_runtime.js. Dados descompactados só nos alvos novos.
var R53_PRATICA_CACHE_;
function r53PraticaDados_(){if(!R53_PRATICA_CACHE_)R53_PRATICA_CACHE_=JSON.parse(Utilities.ungzip(Utilities.newBlob(Utilities.base64Decode(${JSON.stringify(payload)}),'application/gzip')).getDataAsString('UTF-8'));return R53_PRATICA_CACHE_;}
${dadosMontagem}function r53PraticaRestaurar_(e){
 if(!e||!e.range)return false;var range=e.range,r1=range.getRow(),r2=range.getLastRow(),c1=range.getColumn(),c2=range.getLastColumn();
 function toca(a,b,c,d){return r1<=c&&r2>=a&&c1<=d&&c2>=b;}
 function dentro(a,b,c,d){return r1>=a&&r2<=c&&c1>=b&&c2<=d;}
 ${guarda}
 var sheet=range.getSheet(),name=sheet.getName();
 ${rajada.length?"if(!anterior&&name!=='DADOS_R53')return false;\n ":''}if(['FICHA AMALDIÇOADA','DADOS_AM','DADOS_CUSTOM','DADOS_R53','ANALISE'].indexOf(name)<0)return false;
 var data=r53PraticaDados_().filter(function(v){return v[0]===name&&v[1]>=r1&&v[1]<=r2&&v[2]>=c1&&v[2]<=c2;});
 ${rajada.length?`if(name==='DADOS_R53'&&(${montagem})){
  var novas=[],alvos={};
  r53PraticaMontagem_().forEach(function(grupo){
   var c=grupo[0];if(c<c1||c>c2)return;
   grupo[2].forEach(function(r){
    if(r<r1||r>r2)return;
    alvos[r+':'+c]=true;
    novas.push([name,r,c,grupo[1].replace(/\\x01/g,String(r))]);
   });
  });
  data=data.filter(function(v){return !alvos[v[1]+':'+v[2]];}).concat(novas);
 }
 `:''}var fronteira=name==='FICHA AMALDIÇOADA'&&toca(328,4,329,4);
 if(!data.length&&!fronteira)return false;
 var locale=sheet.getParent().getSpreadsheetLocale();
 function value(v){return typeof v==='string'&&v.charAt(0)==='='?r53CargaFormulaNoIdioma_(v,locale):v;}
 // (26/11/2026, etapa 3: sem a Classe 0 da Prática na DADOS_R53, o bloco das linhas 252 e 253 não é gerado)
 ${classeZero.length?`if(name==='DADOS_R53'&&toca(252,1,253,183)){
  var a=Math.max(r1,252),b=Math.min(r2,253),l=Math.max(c1,1),h=Math.min(c2,183),rows=[];
  for(var r=a;r<=b;r++){var line=[];for(var c=l;c<=h;c++){var found=data.filter(function(v){return v[1]===r&&v[2]===c;});if(found.length!==1)throw Error('Prática: célula calculada ausente');line.push(value(found[0][3]));}rows.push(line);}
  sheet.getRange(a,l,rows.length,h-l+1).setValues(rows);
  if(dentro(252,1,253,183))return true;
  data=data.filter(function(v){return v[1]<252;});
 }
`:''}
 // Agrupa por coluna e tipo: textos permanecem textos, inclusive apóstrofos e "0".
 data.sort(function(a,b){return a[2]-b[2]||a[1]-b[1];});var groups=[];
 data.forEach(function(v){var rich=typeof v[3]==='string'&&v[3].charAt(0)!=='=',last=groups[groups.length-1];if(!last||last.c!==v[2]||last.rich!==rich||last.r+last.rows.length!==v[1]){last={r:v[1],c:v[2],rich:rich,rows:[]};groups.push(last);}var val=value(v[3]);
  // O Google também interpreta RichText "0" como número. O escape força
  // texto e é consumido na gravação, preservando um apóstrofo já existente.
  if(rich)val=SpreadsheetApp.newRichTextValue().setText("'"+val).build();
  last.rows.push([val]);
 });
 groups.forEach(function(g){var cell=sheet.getRange(g.r,g.c,g.rows.length,1);if(g.rich)cell.setRichTextValues(g.rows);else cell.setValues(g.rows);});
 // A indicação encosta na Liberação, que ocupa duas linhas mescladas.
 // Recupera a âncora separadamente quando a edição toca um dos dois blocos.
 if(fronteira)sheet.getRange(329,4).setFormula('=DADOS_AM!$KV$36');
 // A rota curta só encerra eventos cobertos por esta correção.
 // Entradas e fórmulas históricas da mesma colagem seguem o editor anterior.
 if(name==='FICHA AMALDIÇOADA'){
  return (fronteira&&dentro(328,4,330,20))||dentro(563,4,565,20)||
         dentro(566,16,567,16)||dentro(566,18,567,20);
 }
 return data.length===(r2-r1+1)*(c2-c1+1);
}
`;
}
function reverterFonte(src){if(src.split(GUARDA).length!==2)throw Error('Guarda de Prática divergente');return src.replace(GUARDA,'');}
module.exports={dados,gerar,colunasMontagem,GUARDA,reverterFonte};
if(require.main===module){const code=gerar();new Function(code);fs.writeFileSync(path.join(root,'apps-script/PraticaCotidiana.gs'),code);console.log(JSON.stringify({bytes:code.length,alvos:dados(undefined,require('./diagnostico-android/tempo_feiticos_plano.json').filter(d=>d.aba==='DADOS_R53')).length+rajadaAlvos.formulas(undefined,colunasMontagem,rajadaAlvos.linhas).length}));}
