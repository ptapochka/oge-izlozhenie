(() => {
const $ = id => document.getElementById(id);
const config = window.SITE_CONFIG || {breakMinutes:5};
const lessons = (window.LESSONS || []).filter(x => x.published !== false).sort((a,b)=>a.number-b.number);
const PROGRESS_KEY = 'oge-static-progress-v1';
let current = null, phase = 'first', ticker = null, deadline = null;
const audio = $('audio');

function show(view){$('catalogView').classList.toggle('hidden',view!=='catalog');$('trainingView').classList.toggle('hidden',view!=='training')}
function fmt(sec){sec=Math.max(0,Math.ceil(sec));return String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0')}
function word(n){const a=n%10,b=n%100;return b>=11&&b<=14?'заданий':a===1?'задание':a>=2&&a<=4?'задания':'заданий'}
function saveProgress(extra={}) {
  if(!current){localStorage.removeItem(PROGRESS_KEY);return}
  const data={lessonId:current.id,phase,deadline,updatedAt:Date.now(),...extra};
  localStorage.setItem(PROGRESS_KEY,JSON.stringify(data));
}
function clearProgress(){localStorage.removeItem(PROGRESS_KEY);deadline=null;stopTicker()}
function renderCatalog(){
  $('breakText').textContent = config.breakMinutes===1 ? 'Одна минута' : `${config.breakMinutes} минут`;
  $('countLabel').textContent=lessons.length+' '+word(lessons.length);
  $('catalog').innerHTML='';
  if(!lessons.length){$('catalog').innerHTML='<div class="empty" style="grid-column:1/-1">Каталог пока пуст.<br>Задания появятся здесь после добавления аудиозаписей.</div>';return}
  lessons.forEach(x=>{
    const el=document.createElement('article');el.className='lesson';
    el.innerHTML=`<div class="number">ЗАДАНИЕ № ${x.number}</div><div class="title"></div><div class="meta">🎧 Аудиозапись · Два прослушивания</div><button class="primary">Начать тренировку</button>`;
    el.querySelector('.title').textContent=x.title;
    el.querySelector('button').onclick=()=>startLesson(x);
    $('catalog').append(el);
  });
}
function setPhase(p){
  phase=p;
  const map={
    first:['🎧','Первое прослушивание','Слушай внимательно. После окончания записи начнётся перерыв.','Этап 1 из 3'],
    break:['⏳','Время на подготовку','Вспомни микротемы и мысленно составь план. Второе прослушивание начнётся после таймера.','Этап 2 из 3'],
    second:['🎧','Второе прослушивание','Сверь свои заметки с текстом и обрати внимание на пропущенные детали.','Этап 3 из 3'],
    done:['✍️','Пора писать изложение','Прослушивания завершены. Теперь напиши изложение самостоятельно.','Тренировка завершена']
  };
  const m=map[p];$('stageIcon').textContent=m[0];$('stageName').textContent=m[1];$('stageHint').textContent=m[2];$('stepLabel').textContent=m[3];
  ['s1','s2','s3'].forEach((id,i)=>{$(id).className='step '+(i<(p==='first'?0:p==='break'?1:p==='second'?2:3)?'done':i===(p==='first'?0:p==='break'?1:p==='second'?2:-1)?'active':'')});
}
function startLesson(item){
  current=item;phase='first';deadline=null;saveProgress();$('lessonNum').textContent='Изложение № '+item.number;$('lessonTitle').textContent=item.title;
  show('training');setPhase('first');$('startBtn').classList.remove('hidden');$('resumeBtn').classList.add('hidden');$('finishBtn').classList.add('hidden');$('clock').textContent='00:00';$('bar').style.width='0%';
}
function startAudio(which){
  if(!current)return;
  setPhase(which);$('startBtn').classList.add('hidden');$('resumeBtn').classList.add('hidden');
  audio.src=new URL(current.audio,document.baseURI).href;audio.currentTime=0;saveProgress({audioTime:0});
  audio.play().then(()=>{}).catch(()=>{$('resumeBtn').classList.remove('hidden');$('stageHint').textContent='Автовоспроизведение заблокировано браузером. Нажми «Продолжить», чтобы запустить запись.'});
}
function stopTicker(){if(ticker){clearInterval(ticker);ticker=null}}
function beginBreak(){
  setPhase('break');deadline=Date.now()+Number(config.breakMinutes||5)*60000;saveProgress();stopTicker();tick();ticker=setInterval(tick,250);
}
function tick(){
  if(!deadline)return;
  const total=Number(config.breakMinutes||5)*60,remaining=Math.max(0,Math.ceil((deadline-Date.now())/1000));
  $('clock').textContent=fmt(remaining);$('bar').style.width=(100*(1-remaining/total))+'%';
  if(remaining<=0){stopTicker();deadline=null;saveProgress({deadline:null});startAudio('second')}
}
audio.addEventListener('ended',()=>{
  if(phase==='first')beginBreak();
  else if(phase==='second'){setPhase('done');$('clock').textContent='✓';$('bar').style.width='100%';$('finishBtn').classList.remove('hidden');saveProgress({phase:'done',deadline:null})}
});
audio.addEventListener('timeupdate',()=>{
  if(audio.duration){$('clock').textContent=fmt(audio.duration-audio.currentTime);$('bar').style.width=(100*audio.currentTime/audio.duration)+'%';saveProgress({audioTime:audio.currentTime})}
});
$('startBtn').onclick=()=>startAudio('first');
$('resumeBtn').onclick=()=>audio.play().then(()=>{$('resumeBtn').classList.add('hidden')}).catch(()=>{});
$('finishBtn').onclick=()=>{audio.pause();current=null;clearProgress();show('catalog')};
$('backCatalog').onclick=()=>{
  if(phase==='break'&&deadline){if(!confirm('Таймер продолжит идти. Вернуться в каталог?'))return}
  if(phase==='first'||phase==='second')audio.pause();
  show('catalog');
};
function restore(){
  let saved;try{saved=JSON.parse(localStorage.getItem(PROGRESS_KEY)||'null')}catch(e){}
  if(!saved)return;
  const item=(window.LESSONS||[]).find(x=>x.id===saved.lessonId);
  if(!item||item.published===false){clearProgress();return}
  current=item;$('lessonNum').textContent='Изложение № '+item.number;$('lessonTitle').textContent=item.title;show('training');
  if(saved.phase==='break' && saved.deadline && saved.deadline>Date.now()){
    deadline=saved.deadline;setPhase('break');$('startBtn').classList.add('hidden');tick();ticker=setInterval(tick,250);
  } else if(saved.phase==='done'){
    setPhase('done');$('clock').textContent='✓';$('bar').style.width='100%';$('finishBtn').classList.remove('hidden');
  } else if(saved.phase==='first'||saved.phase==='second'){
    setPhase(saved.phase);$('startBtn').classList.add('hidden');$('resumeBtn').classList.remove('hidden');
    $('stageHint').textContent='Тренировка восстановлена. Нажми «Продолжить», чтобы продолжить аудиозапись.';
    audio.src=new URL(item.audio,document.baseURI).href;
    audio.addEventListener('loadedmetadata',()=>{if(Number.isFinite(saved.audioTime))audio.currentTime=Math.min(saved.audioTime,audio.duration||saved.audioTime)},{once:true});
  } else {clearProgress();show('catalog')}
}
renderCatalog();restore();
})();