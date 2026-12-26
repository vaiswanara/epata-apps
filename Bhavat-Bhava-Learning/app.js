const data={en:enData,kn:knData,te:telugu};
for(const l of ['en','kn','te'])Object.assign(ui[l],studioUI[l]);
const $=id=>document.getElementById(id),calc=(a,b)=>(a+b-2)%12+1,inverse=(a,c)=>(c-a+12)%12+1;
let mode='direct',a=8,b=8,lang='en',teacher=false,revealed=true,animated=false,progress=12,animationTimer=null;
try{let saved=localStorage.getItem('bhavat-bhava-language');if(Object.hasOwn(data,saved))lang=saved}catch{}
let question=null,correct=0,total=0,answered=false,selectedAnswer=null,quizKind='count';
const T=()=>ui[lang],D=()=>data[lang],modes=['direct','relative','reverse','subject','study','quiz'];
const relation=(x,y)=>lang==='en'?y+' from '+x:x+' '+T().from+' '+y;
const pair=(x,y)=>relation(x,y)+' = '+calc(x,y);
const cells=[[12,1,1],[1,2,1],[2,3,1],[3,4,1],[4,4,2],[5,4,3],[6,4,4],[7,3,4],[8,2,4],[9,1,4],[10,1,3],[11,1,2]];
function show(id,visible){$(id).classList.toggle('hidden',!visible)}
function stopAnimation(){if(animationTimer!==null)clearTimeout(animationTimer);animationTimer=null;animated=false;progress=b}
function setLanguage(l,save=true){if(!Object.hasOwn(data,l))return;lang=l;if(save)try{localStorage.setItem('bhavat-bhava-language',l)}catch{};document.documentElement.lang=l;document.title=T().title;document.querySelectorAll('[data-lang]').forEach(el=>{const active=el.dataset.lang===l;el.classList.toggle('active',active);el.setAttribute('aria-pressed',String(active))});document.querySelectorAll('[data-t]').forEach(el=>{el.textContent=T()[el.dataset.t]||''});
for(const id of ['base','offset','target'])$(id).innerHTML=D().names.map((n,i)=>'<option value="'+(i+1)+'">'+(i+1)+' — '+n+'</option>').join('');
$('subject').innerHTML=subjects[lang].map((n,i)=>'<option value="'+(i+1)+'">'+n+'</option>').join('');
$('topic').innerHTML=topicLabels[lang].map((n,i)=>'<option value="'+(i+1)+'">'+n+'</option>').join('');
$('references').innerHTML=refs[lang].map(([title,verse,meaning])=>'<article class="reference"><h3>'+title+'</h3><div class="verse">'+verse+'</div><p>'+meaning+'</p></article>').join('');
$('teacherToggle').textContent=teacher?T().exitTeacher:T().teacher;updateFullScreenLabel();
if(mode==='quiz'){if(!question)newQuestion();else renderQuiz()}else render();
}
function setMode(m){if(!modes.includes(m))return;stopAnimation();mode=m;if(m==='study')a=8;if(m==='direct')b=a;revealed=!teacher;modes.forEach(k=>{const active=k===m;$(k+'Tab').classList.toggle('active',active);$(k+'Tab').setAttribute('aria-pressed',String(active))});show('explorer',m!=='quiz');show('quiz',m==='quiz');if(m==='quiz'){if(!question)newQuestion();else renderQuiz();return}render()}
function promptText(){const t=T(),c=calc(a,b);return mode==='reverse'?t.reverseQuestion(a,c):mode==='subject'?t.subjectQuestion(subjects[lang][a-1],topicLabels[lang][b-1]):t.directQuestion(a,b)}
function renderChart(){const c=calc(a,b),t=T(),displayAnswer=revealed&&!animated,limit=revealed?(animated?progress:b):1;
$('chart').setAttribute('aria-label',displayAnswer?pair(a,b):promptText());$('chart').innerHTML=cells.map(([n,x,y])=>{const index=inverse(a,n),path=index<=limit,start=n===a,end=displayAnswer&&n===c;return '<div class="house-cell '+(path?'path ':'')+(start?'start ':'')+(end?'end':'')+'" style="grid-area:'+y+' / '+x+'"><span>H'+n+'</span>'+(path&&revealed?'<small>('+index+')</small>':'')+'</div>'}).join('')+'<div class="chart-center"><small>'+t.chart+'</small><strong>'+(displayAnswer?pair(a,b):animated?t.counting:mode==='reverse'?'H'+a+' · H'+c:mode==='subject'?subjects[lang][a-1]:'H'+a+' · '+b+' = ?')+'</strong><small>'+(displayAnswer?(mode==='reverse'?t.reverseResult+': '+b:t.result+': H'+c):t.promptHidden)+'</small></div>';
$('count').innerHTML=Array.from({length:12},(_,i)=>'<span class="step '+(i<limit?'on ':'')+(i===0?'base ':'')+(displayAnswer&&i===b-1?'last ':'')+'">'+calc(a,i+1)+'</span>').join('');
show('answerContent',displayAnswer);show('questionPreview',teacher&&!revealed);$('animate').disabled=animated||(teacher&&!revealed);$('animate').textContent=animated?t.counting:t.animate;$('reveal').textContent=revealed?t.hideAnswer:t.reveal;
}
function render(){const t=T(),d=D(),c=calc(a,b);$('base').value=a;$('offset').value=b;$('target').value=c;$('subject').value=a;$('topic').value=b;
show('baseGroup',mode!=='subject');show('offsetGroup',mode!=='subject'&&mode!=='reverse');show('targetGroup',mode==='reverse');show('subjectGroup',mode==='subject');
$('base').disabled=mode==='study';$('offset').disabled=mode==='direct';
const hints={direct:[t.directHint,t.directDefinition],relative:[t.relativeHint,t.relativeDefinition],reverse:[t.reverseHint,t.reverseDef],subject:[t.subjectHint,t.subjectDef],study:[t.studyHint,t.studyDef]};
$('modeHint').textContent=hints[mode][0];$('modeDefinition').textContent=hints[mode][1];$('subjectDescription').textContent=teacher&&!revealed?'':d.themes[a-1][b-1];$('teacherQuestion').textContent=promptText();
$('resultNumber').innerHTML='<small>'+(mode==='reverse'?t.reverseResult:t.result)+'</small>'+(mode==='reverse'?b:c);$('relation').textContent=pair(a,b);$('resultTitle').textContent=d.names[c-1];$('calculation').textContent=mode==='reverse'?'(('+c+' − '+a+' + 12) mod 12) + 1 = '+b:'(('+a+' + '+b+' − 2) mod 12) + 1 = '+c;
$('countText').textContent=mode==='reverse'?t.relativeExplain(a,c,b):t.countText(a,b,c);$('baseMeaning').textContent=d.names[a-1]+' — '+d.meanings[a-1];$('offsetMeaning').textContent=b+' — '+d.meanings[b-1];$('explanation').textContent=d.themes[a-1][b-1]+'. '+(a===b?d.directNotes[a-1]:t.relativeExplanation(d.names[c-1]));$('resultMeaning').textContent=d.meanings[c-1];
show('studyBox',mode==='study');if(mode==='study'){$('studyQuestion').textContent=studyCases[lang][b-1][0];$('studyCase').textContent=studyCases[lang][b-1][1]}
$('sourceNote').textContent=(a===8&&b===8)?t.source8:((a===8||a===3)&&b===12)?t.source12:t.general;$('copied').textContent='';renderChart();renderMatrix()
}
function changeSelection(x,y,scroll=false){stopAnimation();a=x;b=y;revealed=!teacher;render();if(scroll)window.scrollTo({top:0,behavior:'smooth'})}
function animate(){if(teacher&&!revealed)return;stopAnimation();revealed=true;animated=true;progress=1;renderChart();function tick(){if(progress<b){progress++;renderChart();animationTimer=setTimeout(tick,380)}else{animated=false;animationTimer=null;renderChart()}}animationTimer=setTimeout(tick,380)}
function renderMatrix(){const t=T(),d=D();if(mode==='direct'){$('matrixHeading').textContent=t.directHeading;$('matrixHint').textContent=t.choose;$('matrix').innerHTML='<div class="directcards">'+d.names.map((n,i)=>'<button data-a="'+(i+1)+'" data-b="'+(i+1)+'" class="'+(a===i+1?'selected':'')+'">'+pair(i+1,i+1)+'<small>'+n+'</small></button>').join('')+'</div>'}else if(mode==='subject'||mode==='study'){$('matrixHeading').textContent=mode==='study'?t.studyHeading:t.subjectHeading;$('matrixHint').textContent=mode==='study'?t.studySelect:t.subjectSelect;$('matrix').innerHTML='<div class="directcards">'+topicLabels[lang].map((n,i)=>'<button data-a="'+a+'" data-b="'+(i+1)+'" class="'+(b===i+1?'selected':'')+'">'+n+'<small>'+d.themes[a-1][i]+'</small></button>').join('')+'</div>'}else{$('matrixHeading').textContent=t.relativeHeading;$('matrixHint').textContent=t.matrixHint;$('matrix').innerHTML='<div class="scroll"><table><thead><tr><th>'+t.matrixLabel+'</th>'+d.names.map((_,i)=>'<th>'+ (i+1)+'</th>').join('')+'</tr></thead><tbody>'+d.names.map((n,i)=>'<tr><th title="'+n+'">'+(i+1)+'</th>'+d.names.map((_,j)=>'<td><button aria-label="'+pair(i+1,j+1)+'" data-a="'+(i+1)+'" data-b="'+(j+1)+'" class="'+(i===j?'diag ':'')+(a===i+1&&b===j+1?'selected':'')+'">'+calc(i+1,j+1)+'</button></td>').join('')+'</tr>').join('')+'</tbody></table></div><p class="hint">'+t.matrixLegend+'</p>'}$('matrix').querySelectorAll('button').forEach(el=>el.onclick=()=>changeSelection(+el.dataset.a,+el.dataset.b,true))}
$('base').onchange=e=>{const n=+e.target.value;changeSelection(n,mode==='direct'?n:mode==='reverse'?inverse(n,calc(a,b)):b)};
$('offset').onchange=e=>changeSelection(a,+e.target.value);
$('target').onchange=e=>changeSelection(a,inverse(a,+e.target.value));
$('subject').onchange=e=>changeSelection(+e.target.value,b);
$('topic').onchange=e=>changeSelection(a,+e.target.value);
for(const m of modes)$(m+'Tab').onclick=()=>setMode(m);
$('reset').onclick=()=>changeSelection(8,8);
$('animate').onclick=animate;
$('teacherToggle').onclick=()=>{stopAnimation();teacher=!teacher;revealed=!teacher;document.body.classList.toggle('board',teacher);show('teacherBar',teacher);$('teacherToggle').setAttribute('aria-pressed',String(teacher));$('teacherToggle').textContent=teacher?T().exitTeacher:T().teacher;render()};
$('reveal').onclick=()=>{if(!teacher)return;stopAnimation();revealed=!revealed;render();if(revealed)animate()};
$('boardNext').onclick=()=>{if(mode==='direct'){const n=a%12+1;changeSelection(n,n)}else if(mode==='study'||mode==='subject')changeSelection(a,b%12+1);else{let nextB=b%12+1;changeSelection(nextB===1?a%12+1:a,nextB)}};
function updateFullScreenLabel(){$('fullScreen').textContent=document.fullscreenElement?T().exitFull:T().fullScreen}
$('fullScreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{if(!teacher)$('teacherToggle').click()}updateFullScreenLabel()};
document.addEventListener('fullscreenchange',updateFullScreenLabel);
$('copy').onclick=async()=>{let s=[$('relation').textContent,$('resultTitle').textContent,$('explanation').textContent,$('sourceNote').textContent].join('\n');try{await navigator.clipboard.writeText(s);$('copied').textContent=T().copied}catch{$('copied').textContent=T().copyFailed}};
function newQuestion(){let x=Math.floor(Math.random()*12)+1,y=Math.random()<.4?x:Math.floor(Math.random()*12)+1;question={x,y,c:calc(x,y)};answered=false;selectedAnswer=null;renderQuiz()}
function renderQuiz(){const t=T(),d=D();$('question').textContent=quizKind==='concept'?t.subjectQuestion(subjects[lang][question.x-1],topicLabels[lang][question.y-1]):t.question(question.x,question.y);$('choices').innerHTML=d.names.map((_,i)=>'<button data-n="'+(i+1)+'">'+(i+1)+'</button>').join('');$('choices').querySelectorAll('button').forEach(btn=>{btn.onclick=()=>answer(+btn.dataset.n);if(answered){btn.disabled=true;if(+btn.dataset.n===question.c)btn.classList.add('correct');else if(+btn.dataset.n===selectedAnswer)btn.classList.add('wrong')}});$('feedback').textContent=answered?(selectedAnswer===question.c?t.correct:t.wrong)+' '+t.feedback(question.x,question.y,question.c,d.names[question.c-1]):'';$('nextQuestion').disabled=!answered;$('score').textContent=t.score(correct,total)}
function answer(n){if(answered)return;answered=true;selectedAnswer=n;total++;if(n===question.c)correct++;renderQuiz()}
$('nextQuestion').onclick=()=>{quizKind=quizKind==='count'?'concept':'count';newQuestion()};$('resetQuiz').onclick=()=>{correct=total=0;quizKind='count';newQuestion()};
document.querySelectorAll('[data-lang]').forEach(btn=>btn.onclick=()=>setLanguage(btn.dataset.lang));
setLanguage(lang,false);setMode('direct');
