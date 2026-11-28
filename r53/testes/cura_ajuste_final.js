'use strict';
// O ± recebe a variação final, não identifica a natureza do efeito.
const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const c={};vm.createContext(c);
for(const [file,name] of [['apps-script/Codigo.gs','aplicaPasso_'],['r53/atalho_livre.gs','r53LivrePasso_']]){
 const text=fs.readFileSync(file,'utf8');const start=text.indexOf('function '+name+'(');const end=text.indexOf('\n}',start)+2;
 assert.ok(start>=0&&end>start);vm.runInContext(text.slice(start,end),c);
}
const cases=[
 [1,20,0,9,10,0], // bruto: não deve ganhar redução implícita
 [1,20,0,4,5,0], // cura de 9 já reduzida manualmente para 4
 [1,20,0,1,2,0], // mínimo positivo já calculado
 [19,20,0,4,20,0], // teto
 [5,20,3,-5,3,0], // dano usa temporária primeiro
 [5,20,3,4,9,3], // ajuste positivo não consome temporária
 [10,20,0,1.5,11,0], // fração: o ganho arredonda para baixo (R68)
 [10,20,0,-1.5,8,0], // fração: a perda arredonda para cima
 [10,20,0,0.5,11,0], // ganho abaixo de 1 vale 1
 [10,20,0,-0.5,9,0], // perda abaixo de 1 vale 1
 [10,20,2,-2.5,9,0] // a temporária absorve a perda já arredondada (−3)
];
for(const [a,m,t,p,ea,et] of cases)for(const name of ['aplicaPasso_','r53LivrePasso_']){
 const v=c[name](a,m,t,p);assert.equal(v.atual,ea);assert.equal(v.temp,et);
}
// O preparador das oficiais desfaz e refaz exatamente a troca dos dois arquivos, e recusa a segunda vez.
const fr=require('../diagnostico-android/preparar_fracao_delta');
for(const [file,i] of [['apps-script/Codigo.gs',0],['r53/atalho_livre.gs',1]]){
 const text=fs.readFileSync(file,'utf8'),antes=fr.reverter(text,[i]);
 assert.notEqual(antes,text);assert.equal(fr.preparar(antes,[i]),text);assert.throws(()=>fr.preparar(text,[i]));
}
{const instalado=fr.reverter(fs.readFileSync('apps-script/Codigo.gs','utf8'),[0])+String.fromCharCode(10)+fr.reverter(fs.readFileSync('r53/atalho_livre.gs','utf8'),[1]);
 const pronto=fr.preparar(instalado);assert.equal(fr.reverter(pronto),instalado);assert.ok(fr.trecho().includes('aplicaPasso_'));}
console.log(JSON.stringify({resultado:'OK',casos:cases.length,rotas:2,escopo:'Ajuste final e paridade das duas rotas; não testa cura automática'}));
