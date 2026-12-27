'use strict';
const M=globalThis.HTM;
const APP_VERSION='0.5.0';
let updating=false,registrationPromise=null;
const STORE='hakase-travel-manager-v1';
const $=id=>document.getElementById(id);
const main=$('main'),nav=$('nav'),dialog=$('editor'),form=$('edit-form');
let state=M.blankState(),loadError=null,page='home',editing=null,search='',filter='all';
function el(tag,props={},...children){const n=document.createElement(tag);for(const [k,v] of Object.entries(props)){if(k==='class')n.className=v;else if(k==='text')n.textContent=v;else if(k.startsWith('on'))n.addEventListener(k.slice(2),v);else if(k in n)n[k]=v;else n.setAttribute(k,v);}for(const c of children.flat()){if(c!==null&&c!==undefined)n.append(c);}return n;}
const button=(text,action,cls='secondary',props={})=>el('button',{type:'button',class:cls,onclick:action,...props},text);
const fmtDate=x=>x?x.replaceAll('-','/'):'日付未設定';
const zoneLabel=x=>({'Asia/Tokyo':'日本時間','Europe/Madrid':'スペイン本土時間',UTC:'UTC','その他・現地時間':'現地時間'}[x]||x||'');
const trip=()=>M.activeTrip(state);
function notify(msg,error=false){const n=$('notice');n.textContent=msg;n.className=error?'error':'';n.hidden=!msg;}
try{const raw=localStorage.getItem(STORE);if(raw)state=M.migrateState(JSON.parse(raw));}catch(e){loadError=e.message;notify('保存データを読み込めません。設定からバックアップを復元してください。',true);}
function commit(next){try{M.validateState(next);localStorage.setItem(STORE,JSON.stringify(next));state=next;loadError=null;return true;}catch(e){notify('保存できませんでした。データは変更されていません。 '+e.message,true);return false;}}
function change(fn){if(loadError){notify('保存データの読み込みエラーがあります。先に復元してください。',true);return false;}const next=M.clone(state);fn(next);return commit(next);}
function go(to){page=to;search='';filter='all';notify('');render();window.scrollTo(0,0);}
function head(title,back='home',extra=null){return el('div',{class:'page-head'},button('‹',()=>go(back),'back',{'aria-label':'戻る'}),el('h1',{},title),extra);}
function empty(text,action,label){return el('div',{class:'empty'},el('p',{class:'muted'},text),action?button(label,action,'primary'):null);}
function sectionTitle(title,extra=null){return el('div',{class:'section-title'},el('h2',{},title),extra);}
function render(){main.replaceChildren();nav.hidden=!trip()||loadError!==null;for(const b of nav.querySelectorAll('button')){b.classList.toggle('active',b.dataset.page===page);if(b.dataset.page===page)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');}
  if(loadError&&page!=='settings'){main.append(el('h1',{},'データの復元が必要です'),empty('現在の保存データは上書きしません。設定を開いてください。',()=>go('settings'),'設定を開く'));return;}
  if(page==='settings'){renderSettings();return;}if(page==='trips'||!trip()){renderTrips();return;}if(page==='home'){renderHome();return;}if(page==='calendar'){renderCalendar();return;}if(M.sections[page])renderSection(page);}
function renderTrips(){main.append(el('div',{class:'page-head'},el('h1',{},'旅行一覧'),button('＋ 新規旅行',()=>openEditor('trip'),'primary')));
  if(!state.trips.length){main.append(empty('旅行を作成すると、7種類のリストを管理できます。',()=>openEditor('trip'),'最初の旅行を作る'));return;}
  for(const t of state.trips){const selected=t.id===state.activeTripId;main.append(el('article',{class:'panel'},el('div',{class:'row between'},el('h2',{},t.title),selected?el('span',{class:'chip'},'選択中'):null),el('p',{class:'muted'},`${fmtDate(t.start)} 〜 ${fmtDate(t.end)}`),el('div',{class:'trip-actions'},button('開く',()=>{if(change(s=>{s.activeTripId=t.id;}))go('home');},'primary'),button('編集',()=>openEditor('trip',t)),button('削除',()=>{if(!confirm(`旅行「${t.title}」と全項目を削除しますか？この操作は元に戻せません。`))return;if(change(s=>{s.trips=s.trips.filter(x=>x.id!==t.id);if(s.activeTripId===t.id)s.activeTripId=s.trips[0]?.id||null;})){render();notify('旅行を削除しました。');}},'danger'))));}}
function renderHome(){const t=trip(),countdown=M.tripCountdown(t);
  main.append(el('section',{class:'hero'},el('div',{class:'eyebrow'},'YOUR TRIP'),el('h1',{},t.title),el('p',{id:'trip-countdown','aria-live':'polite'},countdown),el('p',{class:'muted'},`${fmtDate(t.start)} 〜 ${fmtDate(t.end)}`),button('カレンダーを見る',()=>go('calendar'),'primary'),button('旅行を切り替える',()=>go('trips'),'secondary')));
  const progressPanel=el('section',{class:'panel'},el('h2',{},'準備・進捗'));
  for(const k of M.keys.filter(k=>M.sections[k].check)){const {done,total}=M.progress(t.items[k]);const p=el('div',{class:'bar',role:'progressbar','aria-label':M.sections[k].label,'aria-valuemin':'0','aria-valuemax':String(total||1),'aria-valuenow':String(done)},el('div',{}));p.firstChild.style.width=(total?done/total*100:0)+'%';progressPanel.append(el('div',{class:'progress-row'},M.sections[k].label,`${done} / ${total}`),p);}main.append(progressPanel);
  main.append(sectionTitle('旅行の管理'));const grid=el('div',{class:'grid'});for(const k of M.keys){const s=M.sections[k],p=M.progress(t.items[k]);grid.append(el('button',{type:'button',class:'tile',onclick:()=>go(k)},el('span',{class:'emoji','aria-hidden':'true'},s.icon),el('strong',{},s.label),el('small',{},s.check?`${p.done} / ${p.total} 完了`:`${p.total} 件`)));}main.append(grid);
  const now=new Date();const upcoming=M.sorted('events',t.items.events).filter(i=>{const instant=M.eventInstant(i.date,i.time,i.zone);return instant!==null?instant>=now.getTime():M.dayDiff(i.date,now)>=0;}).slice(0,3);
  main.append(sectionTitle('直近の予定',button('すべて',()=>go('events'))));if(!upcoming.length)main.append(empty('これからの予定はまだありません。'));else for(const i of upcoming)main.append(itemCard('events',i));
  const due=['tasks','documents'].flatMap(k=>t.items[k].filter(i=>!i.done&&i.date).map(i=>({k,i}))).sort((a,b)=>a.i.date.localeCompare(b.i.date)).slice(0,4);if(due.length){main.append(sectionTitle('期限のある未完了項目'));for(const {k,i} of due)main.append(itemCard(k,i));}}
let calendarDay='',calendarTrip='',calendarDeadlines=false;
const C=globalThis.HTMCalendar;
function renderCalendar(){
  const t=trip(),now=C.today();
  if(calendarTrip!==t.id||!calendarDay){calendarTrip=t.id;calendarDay=C.initialDay(t);}
  const month=calendarDay.slice(0,7),entries=C.entries(t,calendarDeadlines),weeks=C.weeks(month,entries);
  const choose=date=>{calendarDay=date;render();};
  const shift=delta=>choose(C.shiftMonth(month,delta)+'-01');
  main.append(head('カレンダー'),el('section',{class:'calendar-panel'},
    el('div',{class:'calendar-toolbar'},button('‹',()=>shift(-1),'secondary',{'aria-label':'前の月'}),el('h2',{},`${month.slice(0,4)}年 ${Number(month.slice(5))}月`),button('›',()=>shift(1),'secondary',{'aria-label':'次の月'})),
    el('div',{class:'calendar-actions'},button('今日',()=>choose(now)),button('旅行の開始',()=>choose(t.start||C.initialDay(t))),el('label',{class:'calendar-toggle'},el('input',{type:'checkbox',checked:calendarDeadlines,onchange:e=>{calendarDeadlines=e.target.checked;render();}}),'期限も表示')),
    el('div',{class:'calendar-legend'},...C.kinds.filter(k=>calendarDeadlines||!M.sections[k].check).map(k=>el('span',{class:'calendar-key cal-'+k},M.sections[k].icon+' '+M.sections[k].label))),
    el('div',{class:'calendar-weekdays'},...['月','火','水','木','金','土','日'].map(d=>el('span',{},d))),
    ...weeks.map(week=>{
      const dayButtons=el('div',{class:'calendar-days'},...week.days.map(date=>button(String(Number(date.slice(-2))),()=>choose(date),'calendar-day'+(date.slice(0,7)!==month?' outside':'')+(date===now?' today':'')+(date===calendarDay?' selected':'')+(t.start&&t.end&&date>=t.start&&date<=t.end?' in-trip':''),{'aria-label':date,'aria-pressed':String(date===calendarDay),...(date===now?{'aria-current':'date'}:{})})));
      const bands=el('div',{class:'calendar-bands'});
      for(const {entry,start,end,lane,continuesBefore,continuesAfter} of week.bars){
        const b=button(entry.item.title,()=>openEditor(entry.key,entry.item),'calendar-band cal-'+entry.key+(continuesBefore?' continued-left':'')+(continuesAfter?' continued-right':'')+(entry.item.done&&M.sections[entry.key].check?' calendar-done':''),{'aria-label':M.sections[entry.key].label+' '+entry.item.title+' を編集',title:M.sections[entry.key].label+' '+entry.item.title});
        b.style.gridColumn=`${start+1} / ${end+2}`;b.style.gridRow=String(lane+1);bands.append(b);
      }
      const more=el('div',{class:'calendar-more'},...week.hidden.map((n,i)=>n?button('+'+n,()=>choose(week.days[i]),'calendar-overflow',{'aria-label':week.days[i]+' のほか '+n+' 件'}):el('span',{})));
      return el('div',{class:'calendar-week'},dayButtons,bands,week.hidden.some(Boolean)?more:null);
    }),el('p',{class:'muted calendar-hint'},'帯は登録した現地の日付で表示。宿泊はチェックアウト日も含みます。日付を選ぶと詳細を確認できます。')));
  const dayEntries=C.onDay(entries,calendarDay);
  main.append(sectionTitle(fmtDate(calendarDay)+' の予定',button('＋ 日程',()=>{openEditor('events');$('field-date').value=calendarDay;},'primary')));
  if(!dayEntries.length)main.append(empty('この日の予定はありません。'));
  else for(const entry of dayEntries){const card=itemCard(entry.key,entry.item);card.classList.add('calendar-detail','detail-'+entry.key);card.querySelector('.body').prepend(el('span',{class:'calendar-key cal-'+entry.key},M.sections[entry.key].icon+' '+M.sections[entry.key].label));main.append(card);}
}
function meta(k,i){switch(k){case'flights':return [i.direction+' · '+i.from+' → '+i.to,'出発 '+fmtDate(i.date)+(i.time?' '+i.time:'')+' '+zoneLabel(i.zone),'到着 '+fmtDate(i.endDate)+(i.endTime?' '+i.endTime:'')+' '+zoneLabel(i.endZone),i.reference?'予約：'+i.reference:'',i.seat?'座席：'+i.seat:'',i.baggage?'荷物：'+i.baggage:''].filter(Boolean).join('\n');case'events':return [fmtDate(i.date)+(i.time?' '+i.time+' '+zoneLabel(i.zone):' 終日・時刻未設定'),i.endDate?'→ '+fmtDate(i.endDate)+(i.endTime?' '+i.endTime+' '+zoneLabel(i.endZone):''):'',i.transport!=='指定なし'?'交通手段：'+i.transport:'',i.departure&&i.arrival?i.departure+' → '+i.arrival:i.departure?'出発：'+i.departure:i.arrival?'到着：'+i.arrival:'',i.service?'路線・便名：'+i.service:'',i.place].filter(Boolean).join('\n');case'stays':return [fmtDate(i.date)+(i.endDate?' 〜 '+fmtDate(i.endDate):''),i.place,i.reference].filter(Boolean).join('\n');case'tasks':return [i.date?'期限 '+fmtDate(i.date):'',i.place,i.priority==='高'?'優先度：高':i.priority==='低'?'優先度：低':''].filter(Boolean).join(' · ');case'shopping':return [i.quantity,i.place,i.price?`${i.price} ${i.currency}`:''].filter(Boolean).join(' · ');case'packing':return [i.quantity,i.group==='未分類'?'':i.group].filter(Boolean).join(' · ');case'documents':return [i.date?'期限 '+fmtDate(i.date):'',i.place,i.format==='未指定'?'':i.format].filter(Boolean).join(' · ');}}
function itemCard(k,i){const s=M.sections[k];const card=el('article',{class:'item'+(s.check&&i.done?' done':'')});if(s.check){card.append(el('input',{type:'checkbox',class:'check',checked:i.done,'aria-label':i.title+' 完了',onchange:e=>{if(change(st=>{M.activeTrip(st).items[k].find(x=>x.id===i.id).done=e.target.checked;})){render();notify('保存しました。');}else e.target.checked=i.done;}}));}const body=el('div',{class:'body'},el('h3',{},i.title));const m=meta(k,i);if(m)body.append(el('p',{class:'meta'},m));if(i.notes)body.append(el('p',{},i.notes));card.append(body,button('編集',()=>openEditor(k,i),'edit',{'aria-label':i.title+' を編集'}));return card;}
function renderSection(k){const s=M.sections[k],t=trip();main.append(head(s.icon+' '+s.label,'home',button('＋ 追加',()=>openEditor(k),'primary')));const filters=el('div',{class:'filter-row'});const input=el('input',{type:'search',placeholder:'リスト内を検索',value:search,'aria-label':'検索',oninput:e=>{search=e.target.value;renderList(k);}});filters.append(input);if(s.check){const select=el('select',{'aria-label':'完了状況',onchange:e=>{filter=e.target.value;renderList(k);}},...[['all','すべて'],['open','未完了'],['done','完了']].map(([value,label])=>el('option',{value},label)));select.value=filter;filters.append(select);}main.append(filters,el('div',{id:'items-list'}));renderList(k);}
function renderList(k){const list=$('items-list');if(!list)return;const s=M.sections[k],all=trip().items[k];const q=search.trim().toLowerCase();const found=M.sorted(k,all).filter(i=>(!s.check||filter==='all'||i.done===(filter==='done'))&&(!q||s.fields.some(([key])=>i[key].toLowerCase().includes(q))));list.replaceChildren(el('p',{class:'muted',style:'margin:0 0 10px'},s.check?`${M.progress(all).done} / ${all.length} 完了 · ${found.length} 件表示`:`${found.length} 件表示`));if(!found.length)list.append(empty(all.length?'条件に一致する項目がありません。':'まだ項目がありません。',all.length?null:()=>openEditor(k),'最初の項目を追加'));else for(const i of found)list.append(itemCard(k,i));}
function openEditor(k,record=null){if(loadError)return;editing={k,id:record?.id||null,tripId:trip()?.id};const fields=k==='trip'?M.tripFields:M.sections[k].fields;$('editor-title').textContent=(record?'編集：':'追加：')+(k==='trip'?'旅行':M.sections[k].label);$('form-error').textContent='';const wrapper=$('fields');wrapper.replaceChildren();for(const [key,label,type,required,choices] of fields){if(k==='events'&&key==='transport')wrapper.append(el('h3',{style:'margin:20px 0 10px'},'移動情報（任意）'));const id='field-'+key;let value=record?.[key]??(choices?choices[0]:'');if(!record&&key==='date'&&['events','stays','flights'].includes(k))value=trip()?.start||'';if(!record&&k==='flights'&&['zone','endZone'].includes(key)){const localZone=Intl.DateTimeFormat().resolvedOptions().timeZone;if(choices?.includes(localZone))value=localZone;}let input;if(type==='select'){input=el('select',{id,name:key},...choices.map(x=>el('option',{value:x},key==='zone'||key==='endZone'?zoneLabel(x):x)));input.value=value;}else if(type==='textarea')input=el('textarea',{id,name:key,value,maxLength:10000});else input=el('input',{id,name:key,type,value,required:!!required,...(type==='number'?{min:'0',max:'1000000000000',step:'0.01',inputMode:'decimal'}:type==='text'?{maxLength:10000}:{})});wrapper.append(el('div',{class:'field'},el('label',{htmlFor:id},label+(required?' *':'')),input));}
  if(k!=='trip'&&M.sections[k].check)wrapper.append(el('div',{class:'field'},el('label',{htmlFor:'field-done'},'完了'),el('input',{id:'field-done',name:'done',type:'checkbox',checked:record?.done||false})));
  if(record&&k!=='trip')wrapper.append(button('この項目を削除',()=>{if(!confirm(`「${record.title}」を削除しますか？`))return;if(change(st=>{const t=st.trips.find(t=>t.id===editing.tripId);t.items[k]=t.items[k].filter(i=>i.id!==record.id);})){dialog.close();render();notify('項目を削除しました。');}},'danger'));
  dialog.showModal();}
form.addEventListener('submit',e=>{e.preventDefault();const {k,id,tripId}=editing;const fields=k==='trip'?M.tripFields:M.sections[k].fields;const values=Object.fromEntries(fields.map(([key])=>[key,$('field-'+key).value.trim()]));try{if(k==='trip'){if(id){const old=state.trips.find(t=>t.id===id);M.validateTrip({...old,...values});if(!change(st=>Object.assign(st.trips.find(t=>t.id===id),values)))throw Error('保存に失敗しました。');}else{const t=M.createTrip(values);if(!change(st=>{st.trips.push(t);st.activeTripId=t.id;}))throw Error('保存に失敗しました。');page='home';}}else{const item={id:id||M.uid(),...(k==='events'?M.normalizeEvent(values):values),done:!!$('field-done')?.checked};M.validateItem(k,item);if(!change(st=>{const t=st.trips.find(t=>t.id===tripId);if(id)t.items[k]=t.items[k].map(x=>x.id===id?item:x);else t.items[k].push(item);}))throw Error('保存に失敗しました。');}dialog.close();render();notify('保存しました。');}catch(err){$('form-error').textContent=err.message;}});
$('close-editor').onclick=$('cancel-editor').onclick=()=>dialog.close();
function exportBackup(){let raw;try{raw=loadError?localStorage.getItem(STORE):JSON.stringify(state,null,2);if(raw===null)throw Error('保存データがありません。');const url=URL.createObjectURL(new Blob([raw],{type:'application/json'}));const a=el('a',{href:url,download:`htm-${new Date().toISOString().slice(0,10)}${loadError?'-recovery':''}.json`});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);notify('バックアップのダウンロードを開始しました。');}catch(e){notify('書き出しできませんでした。 '+e.message,true);}}
$('import-file').addEventListener('change',async e=>{const file=e.target.files[0];e.target.value='';if(!file)return;try{if(file.size>5*1024*1024)throw Error('ファイルが5MBを超えています。');const next=M.migrateState(JSON.parse(await file.text()));if(!confirm(`バックアップ（${next.trips.length}件の旅行）を復元しますか？現在の全データを置き換えます。必要なら先に書き出してください。`))return;if(commit(next)){go(next.trips.length?'home':'trips');notify('バックアップを復元しました。');}}catch(err){notify('復元できませんでした。現在のデータは変更されていません。 '+err.message,true);}});
let installEvent=null;window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvent=e;if(page==='settings')render();});window.addEventListener('appinstalled',()=>{installEvent=null;if(page==='settings')render();});
function renderSettings(){main.append(head('設定',trip()?'home':'trips'),el('section',{class:'panel'},el('h2',{},'データ管理'),el('p',{class:'muted'},'旅行データはこのブラウザ・端末内に保存されます。端末変更やブラウザデータ削除の前に書き出してください。'),el('div',{class:'setting-buttons'},button('↓ バックアップを書き出す',exportBackup),button('↑ バックアップを復元する',()=>$('import-file').click())),el('p',{class:'muted'},'バックアップは暗号化されていません。第三者に渡さず、安全な場所で保管してください。復元は全データの置き換えです。')));
 const install=el('section',{class:'panel'},el('h2',{},'ホーム画面・オフライン'),el('p',{class:'muted',id:'offline-info'},'オフライン準備状態を確認中…'),el('p',{class:'muted'},'Chromeのメニューから「ホーム画面に追加」または「アプリをインストール」を選択できます。'));if(installEvent)install.append(button('アプリをインストール',async()=>{const ev=installEvent;installEvent=null;await ev.prompt();render();},'primary'));if(navigator.storage?.persist)install.append(button('端末内データの永続保存を申請',async()=>{try{const ok=await navigator.storage.persist();notify(ok?'永続保存が許可されました。バックアップも引き続き必要です。':'永続保存は許可されませんでした。バックアップを利用してください。');}catch{notify('永続保存を申請できませんでした。',true);}}));main.append(install,el('section',{class:'panel'},el('h2',{},'アプリの更新'),el('p',{class:'muted'},'現在のバージョン：v'+APP_VERSION),el('p',{class:'muted'},'インターネットに接続して更新を確認できます。旅行データは削除されません。'),el('div',{class:'setting-buttons'},button(updating?'更新を確認中…':'↻ アップデートを確認・適用',checkAppUpdate,'primary',{id:'check-update',disabled:updating}))),el('p',{class:'muted'},'HAKASE Travel Manager v'+APP_VERSION+' · データ同期なし'));updateOffline();}
async function checkAppUpdate(){
  if(updating)return;
  if(!registrationPromise){notify('このブラウザではアプリを更新できません。',true);return;}
  if(navigator.onLine===false){notify('インターネットに接続してから更新してください。',true);return;}
  updating=true;const b=$('check-update');if(b){b.disabled=true;b.textContent='更新を確認中…';}notify('更新を確認しています…');
  try{
    const reg=await registrationPromise;if(!reg)throw Error('アプリの準備が完了していません。');
    const result=await globalThis.HTMUpdater.checkUpdate(reg,navigator.serviceWorker,APP_VERSION);
    if(result.updated){
      if(page==='settings'&&!dialog.open){location.reload();return;}
      notify('新版の準備ができました。編集を保存して、設定から再度更新してください。');
    }else notify('現在は最新バージョン（v'+result.version+'）です。');
  }catch(err){notify('更新を完了できませんでした。旅行データはそのままです。 '+err.message,true);}
  finally{updating=false;const b=$('check-update');if(b){b.disabled=false;b.textContent='↻ アップデートを確認・適用';}}
}
function refreshCountdown(){const n=$('trip-countdown');if(n&&trip())n.textContent=M.tripCountdown(trip());}
setInterval(refreshCountdown,60000);document.addEventListener('visibilitychange',refreshCountdown);
function updateOffline(){const info=$('offline-info');if(info)info.textContent=navigator.serviceWorker?.controller?'オフライン用ファイルの準備済み。機内モードで再起動して確認してください。':'オフライン準備未確認。HTTPSまたはlocalhostで開き、一度再読み込みしてください。';}
$('settings').onclick=()=>go('settings');nav.addEventListener('click',e=>{const b=e.target.closest('button[data-page]');if(b)go(b.dataset.page);});
if('serviceWorker'in navigator){navigator.serviceWorker.addEventListener('controllerchange',updateOffline);registrationPromise=navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(reg=>{updateOffline();return reg;}).catch(()=>{updateOffline();notify('オフライン準備に失敗しました。HTTPSで開いてください。',true);return null;});}
render();
