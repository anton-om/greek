#!/usr/bin/env node
// Проверка words.js: дубликаты внутри набора, повторы между наборами,
// одиночные дополнительные слова, входящие в словосочетания. Правила: docs/adding-lessons.md
global.window={};require(require('path').join(__dirname,'..','words.js'));
var S=window.WORD_SETS,errors=0;
// Тема (поле t) обязательна и должна быть из window.TOPICS.
var TOPICS={};(window.TOPICS||[]).forEach(function(q){TOPICS[q[0]]=q[1];});
S.forEach(function(s){s.words.concat(s.extra||[]).forEach(function(w){if(!w.t||!TOPICS[w.t]){console.log('  ОШИБКА: '+s.id+' «'+w.gr+'»: нет темы или тема не из TOPICS: '+w.t);errors++;}});});
var strip=function(s){return s.toLowerCase().replace(/[;?!.,·…:«»"()]/g,' ').replace(/\s+/g,' ').trim();};
// Основное слово может повторяться в основной лексике другого урока (в наборе Custom дубли
// схлопываются); дополнительное слово не должно повторять ничего в других уроках.
var seen={};
S.forEach(function(s){
  var all=s.words.concat(s.extra||[]),keys=all.map(function(w){return w.gr.toLowerCase();});
  var dups=keys.filter(function(k,i){return keys.indexOf(k)!==i;});
  console.log(s.id+': основных '+s.words.length+', дополнительных '+(s.extra||[]).length);
  dups.forEach(function(d){console.log('  ОШИБКА: дубликат внутри набора: '+d);errors++;});
  keys.forEach(function(k,i){var x=i>=s.words.length;
    if(seen[k]&&(x||seen[k].x)){console.log('  ОШИБКА: '+k+' уже есть в '+seen[k].id+(x?' (дополнительное слово не повторяется)':' (там оно дополнительное: перенеси в основную лексику)'));errors++;}
    if(!seen[k])seen[k]={id:s.id,x:x};});
});
var phrases=[];
S.forEach(function(s){s.words.concat(s.extra||[]).forEach(function(w){var t=strip(w.gr);if(t.split(' ').length>1&&!/^(ο|η|το|οι|τα) [^ ]+$/.test(t))phrases.push({set:s.id,gr:w.gr,tokens:t.split(' ')});});});
S.forEach(function(s){(s.extra||[]).forEach(function(w){var t=strip(w.gr);if(t.split(' ').length!==1)return;phrases.forEach(function(p){if(p.tokens.indexOf(t)>=0){console.log('  ОШИБКА: '+s.id+' extra «'+w.gr+'» входит в «'+p.gr+'» ('+p.set+')');errors++;}});});});
// grammar.js: у каждого существительного есть запись plural (форма или null), у каждого
// однословного глагола — спряжение; лишних ключей нет.
require(require('path').join(__dirname,'..','grammar.js'));
function gapParts(show,full){
  var fixed=String(show).split(/_+/),gaps=[],pos=0,s=String(full);
  for(var i=0;i<fixed.length-1;i++){pos+=fixed[i].length;var nxt=fixed[i+1],end=i+1===fixed.length-1?(nxt?s.lastIndexOf(nxt):s.length):s.indexOf(nxt,pos+1);if(end<pos)end=pos;gaps.push(s.slice(pos,end));pos=end;}
  return {fixed:fixed,gaps:gaps};
}
var G=window.GRAMMAR,known={};
S.forEach(function(s){s.words.concat(s.extra||[]).forEach(function(w){known[w.gr]=1;
  if(w.pos==='n'&&!(w.gr in G.plural)){console.log('  ОШИБКА: нет plural в grammar.js: '+w.gr);errors++;}
  if(w.pos==='v'&&!/\s/.test(w.gr)&&!(w.gr in G.verbs)){console.log('  ОШИБКА: нет спряжения в grammar.js: '+w.gr);errors++;}
  if(w.pos==='v'&&G.verbs[w.gr]){var e=G.verbs[w.gr];if(!(e.ru&&e.ru.length===6)||!(e.f?e.f.length===6:/^(1|2a|2b)$/.test(e.c))){console.log('  ОШИБКА: неполная запись глагола: '+w.gr);errors++;}}
});});
Object.keys(G.plural).forEach(function(k){if(!known[k]){console.log('  ОШИБКА: plural для слова не из words.js: '+k);errors++;}});
['cases','gen','prep'].forEach(function(cs){Object.keys(G[cs]||{}).forEach(function(k){if(!known[k]){console.log('  ОШИБКА: упражнение на падеж для слова не из words.js: '+k);errors++;}
  (G[cs][k]||[]).forEach(function(e){if(!(e.length===3&&e.every(function(x){return typeof x==='string'&&x;}))){console.log('  ОШИБКА: неполное упражнение на падеж: '+k);errors++;return;}
    var parts=e[0].split(/_+/),pos=0,ok=true;parts.forEach(function(q){var i=e[1].indexOf(q,pos);if(i<0)ok=false;else pos=i+q.length;});
    if(!ok){console.log('  ОШИБКА: пропуски не совпадают с полным предложением: '+e[0]+' / '+e[1]);errors++;}
    // Режим «Падежи: пишем» вписывает пропуски в поля: каждый пропуск должен быть непустым.
    var gp=gapParts(e[0],e[1]);if(gp.fixed.map(function(f,i){return f+(gp.gaps[i]||'');}).join('')!==e[1]||gp.gaps.some(function(x){return !x.trim();})){console.log('  ОШИБКА: пропуск не восстанавливается по полному предложению: '+e[0]+' / '+e[1]);errors++;}});});});
// mix: комбинированные упражнения с ролями пропусков (см. docs/adding-lessons.md).
var PREP_RE=/^(στ|σε|από|με|για|χωρίς|μετά|πριν|προς|μέχρι|κάτω|πάνω|δίπλα|κοντά|μέσω|εξαιτίας|λόγω)/;
function verbVariants(gr,p){var e=G.verbs[gr];if(!e)return null;var g=gr,f;
  if(e.f)f=e.f;else if(e.c==='1'){var st=g.replace(/ω$/,'');f=[st+'ω',st+'εις',st+'ει',st+'ουμε',st+'ετε',st+'ουν / '+st+'ουνε'];}
  else if(e.c==='2a'){var sa=g.replace(/(άω|ώ)$/,'');f=[sa+'ώ / '+sa+'άω',sa+'άς',sa+'ά / '+sa+'άει',sa+'άμε / '+sa+'ούμε',sa+'άτε',sa+'άνε / '+sa+'ούν / '+sa+'ούνε'];}
  else{var sb=g.replace(/ώ$/,'');f=[sb+'ώ',sb+'είς',sb+'εί',sb+'ούμε',sb+'είτε',sb+'ούν / '+sb+'ούνε'];}
  return String(f[p]||'').split('/').map(function(x){return x.trim().toLowerCase();});}
// Форма прилагательного для роли adj (тот же расчёт, что в index.html): код — род m/f/n, p — мн. ч., a — винительный.
function adjForm(gr,code,adja){
  var m=/^([mfn])(p?)(a?)$/.exec(code||'');if(!m)return null;var gd=m[1],pl=!!m[2],acc=!!m[3],st,e;
  if(/ής$/.test(gr)){st=gr.slice(0,-2);e=pl?(gd==='n'?'ή':'είς'):(gd==='n'?'ές':(acc?'ή':'ής'));return st+e;}
  if(/ύς$/.test(gr)){st=gr.slice(0,-2);e=pl?(gd==='m'?(acc?'ιούς':'ιοί'):gd==='f'?'ιές':'ιά'):(gd==='m'?(acc?'ύ':'ύς'):gd==='f'?'ιά':'ύ');return st+e;}
  var x=/(ός|ος)$/.exec(gr);if(!x)return null;st=gr.slice(0,-2);var s=x[1]==='ός';
  var fa=/[αεηιουωάέήίόύώ]$/.test(st)||(adja||[]).indexOf(gr)>=0;
  e=pl?(gd==='m'?(acc?(s?'ούς':'ους'):(s?'οί':'οι')):gd==='f'?(s?'ές':'ες'):(s?'ά':'α')):(gd==='m'?(acc?(s?'ό':'ο'):(s?'ός':'ος')):gd==='f'?(fa?(s?'ά':'α'):(s?'ή':'η')):(s?'ό':'ο'));
  return st+e;}
var POS={};S.forEach(function(s){s.words.concat(s.extra||[]).forEach(function(w){POS[w.gr]=w.pos;});});
// pron: упражнения на местоимения, тот же формат; ключ — слово основной лексики (в сеанс берутся только основные слова).
var mainWord={};S.forEach(function(s){s.words.forEach(function(w){mainWord[w.gr]=1;});});
var mixN=0,pronN=0;['mix','pron'].forEach(function(src){Object.keys(G[src]||{}).forEach(function(k){if(!known[k]){console.log('  ОШИБКА: комбинированное упражнение для слова не из words.js: '+k);errors++;}
  if(src==='pron'&&!mainWord[k]){console.log('  ОШИБКА: упражнение на местоимения для слова не из основной лексики: '+k);errors++;}
  G[src][k].forEach(function(e){if(src==='pron'){pronN++;if(!(e[3]||[]).some(function(r){return /^(poss:|dem:(αυτός|εκείνος):)/.test(r);})){console.log('  ОШИБКА: в упражнении на местоимения нет роли poss или dem: '+e[0]);errors++;}}else mixN++;var gp=gapParts(e[0],e[1]),roles=e[3]||[];
    if(gp.fixed.map(function(f,i){return f+(gp.gaps[i]||'');}).join('')!==e[1]||gp.gaps.some(function(x){return !x.trim();})){console.log('  ОШИБКА: пропуск не восстанавливается: '+e[0]+' / '+e[1]);errors++;}
    if(roles.length!==gp.gaps.length){console.log('  ОШИБКА: ролей '+roles.length+', пропусков '+gp.gaps.length+': '+e[0]);errors++;}
    roles.forEach(function(r,i){var m=String(r).split(':'),gap=(gp.gaps[i]||'').trim().toLowerCase();
      if(m[0]==='v'){var vs=verbVariants(m[1],+m[2]);if(!vs){console.log('  ОШИБКА: глагол не из grammar.js: '+m[1]+' ('+e[0]+')');errors++;return;}
        var before=gp.fixed[i],ok=false;for(var s=0;s<=before.length&&!ok;s++){var st=before.slice(s);if(!/\s/.test(st)&&vs.indexOf((st+gap).toLowerCase())>=0)ok=true;}
        if(!ok){console.log('  ОШИБКА: форма глагола не совпадает: '+m[1]+' лицо '+m[2]+', пропуск «'+gap+'» ('+e[0]+')');errors++;}}
      else if(m[0]==='prep'){if(!PREP_RE.test(gap)){console.log('  ОШИБКА: в пропуске с ролью prep нет предлога: «'+gap+'» ('+e[0]+')');errors++;}}
      else if(/^(acc|accp|gen|genp|pl)$/.test(m[0])){if(!known[m[1]]){console.log('  ОШИБКА: слово роли не из words.js: '+m[1]+' ('+e[0]+')');errors++;}}
      else if(m[0]==='adj'){var af=adjForm(m[1],m[2],G.adja);
        if(POS[m[1]]!=='adj'||!af){console.log('  ОШИБКА: роль adj: нет прилагательного или формы: '+r+' ('+e[0]+')');errors++;return;}
        var bf=gp.fixed[i],okA=false;for(var q=0;q<=bf.length&&!okA;q++){var sa=bf.slice(q);if(!/\s/.test(sa)&&(sa+gap).toLowerCase()===af.toLowerCase())okA=true;}
        if(!okA){console.log('  ОШИБКА: форма прилагательного не совпадает: '+r+' → '+af+', пропуск «'+gap+'» ('+e[0]+')');errors++;}
        var ng=m[3]?(/^(ο|οι) /.test(m[3])?'m':/^η /.test(m[3])?'f':'n'):'';
        if(!m[3]||!known[m[3]]||(/^(ο|η|το) /.test(m[3])&&ng!==m[2].charAt(0))){console.log('  ОШИБКА: роль adj: существительное не из words.js или род не совпадает: '+r+' ('+e[0]+')');errors++;}}
      else if(m[0]==='dem'){
        // Указательное местоимение (αυτός, εκείνος) или вопросительное слово (ποιος, πόσος): склоняется как -ος/-η(-α)/-ο,
        // в винительном мужского рода ед. ч. на -ν (кроме πόσος: πόσο).
        var df=/^(αυτός|εκείνος|ποιος|πόσος)$/.test(m[1])&&known[m[1]]?adjForm(m[1],m[2],[]):null;if(df&&m[2]==='ma'&&m[1]!=='πόσος')df+='ν';
        if(!df){console.log('  ОШИБКА: роль dem: нет местоимения или формы: '+r+' ('+e[0]+')');errors++;return;}
        var bd=gp.fixed[i],okD=false;for(var qd=0;qd<=bd.length&&!okD;qd++){var sd=bd.slice(qd);if(!/\s/.test(sd)&&(sd+gap).toLowerCase()===df.toLowerCase())okD=true;}
        if(!okD){console.log('  ОШИБКА: форма местоимения не совпадает: '+r+' → '+df+', пропуск «'+gap+'» ('+e[0]+')');errors++;}
        var nd=m[3]?(/^(ο|οι) /.test(m[3])?'m':/^η /.test(m[3])?'f':'n'):'';
        if(!m[3]||!known[m[3]]||(/^(ο|η|το) /.test(m[3])&&nd!==m[2].charAt(0))){console.log('  ОШИБКА: роль dem: существительное не из words.js или род не совпадает: '+r+' ('+e[0]+')');errors++;}}
      else if(m[0]==='poss'){if(!/^(μου|σου|του|της|μας|σας|τους)$/.test(m[1])||gap!==m[1]){console.log('  ОШИБКА: роль poss: в пропуске не то притяжательное местоимение: '+r+', пропуск «'+gap+'» ('+e[0]+')');errors++;}}
      else{console.log('  ОШИБКА: неизвестная роль '+r+' ('+e[0]+')');errors++;}});});});});
console.log('Комбинированных упражнений: '+mixN+', на местоимения: '+pronN+'.');
console.log('Упражнений на винительный падеж: '+Object.keys(G.cases||{}).reduce(function(n,k){return n+G.cases[k].length;},0)+', на родительный: '+Object.keys(G.gen||{}).reduce(function(n,k){return n+G.gen[k].length;},0)+', на предлоги: '+Object.keys(G.prep||{}).reduce(function(n,k){return n+G.prep[k].length;},0)+'.');
Object.keys(G.verbs).forEach(function(k){if(!known[k]){console.log('  ОШИБКА: спряжение для слова не из words.js: '+k);errors++;}});
console.log('Существительных с мн. ч.: '+Object.keys(G.plural).filter(function(k){return G.plural[k];}).length+', глаголов со спряжением: '+Object.keys(G.verbs).length+'.');
var tc={};S.forEach(function(s){s.words.concat(s.extra||[]).forEach(function(w){tc[w.t]=(tc[w.t]||0)+1;});});
console.log('Темы: '+Object.keys(TOPICS).map(function(k){return TOPICS[k]+' '+(tc[k]||0);}).join(', ')+'.');
// sentences.js: предложения режимов 9 и 10, по слову; ключ — слово из words.js, у каждого
// слова по 5 разных предложений с переводом.
require(require('path').join(__dirname,'..','sentences.js'));
var SN=window.SENTENCES||{},sn=0,noSent=0;
Object.keys(SN).forEach(function(k){
  if(!known[k]){console.log('  ОШИБКА: предложения для слова не из words.js: '+k);errors++;return;}
  var ss={};SN[k].forEach(function(x){sn++;var t=strip(x[0]||'');
    if(!x[0]||!x[1]){console.log('  ОШИБКА: «'+k+'»: предложение без текста или перевода');errors++;}
    if(ss[t]){console.log('  ОШИБКА: «'+k+'»: повтор предложения «'+x[0]+'»');errors++;}ss[t]=1;});
  if(SN[k].length!==5){console.log('  ОШИБКА: «'+k+'»: предложений '+SN[k].length+' вместо 5');errors++;}
});
Object.keys(known).forEach(function(k){if(!SN[k]){console.log('  ОШИБКА: нет предложений в sentences.js: '+k);noSent++;errors++;}});
console.log('Предложений: '+sn+', слов без предложений: '+noSent+'.');
console.log(errors?'Ошибок: '+errors:'Ошибок нет.');
process.exit(errors?1:0);
