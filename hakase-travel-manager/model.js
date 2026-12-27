/* Data schema and validation, independent of the UI. */
(function(root){
  'use strict';
  const zoneOptions=[...new Set(['Asia/Tokyo','Europe/Madrid','UTC',...(Intl.supportedValuesOf?.('timeZone')||[]),'その他・現地時間'])];
  const sections={
    events:{label:'日程',icon:'📅',check:false,fields:[['title','予定名','text',true],['date','開始日','date',true],['time','開始時刻','time'],['zone','開始の現地時間','select',false,zoneOptions],['endDate','終了日（任意）','date'],['endTime','終了時刻','time'],['endZone','終了の現地時間','select',false,zoneOptions],['place','場所・移動先','text'],['notes','メモ・予約情報','textarea']]},
    stays:{label:'滞在先',icon:'🏨',check:false,fields:[['title','宿泊先名','text',true],['date','チェックイン日','date',true],['endDate','チェックアウト日','date'],['place','住所','text'],['reference','予約番号・連絡先','text'],['notes','メモ','textarea']]},
    tasks:{label:'やること',icon:'✅',check:true,fields:[['title','やること','text',true],['date','期限（任意）','date'],['place','場所','text'],['priority','優先度','select',false,['普通','高','低']],['notes','メモ','textarea']]},
    shopping:{label:'買うもの',icon:'🛍️',check:true,fields:[['title','品名','text',true],['quantity','数量・サイズ','text'],['place','購入場所','text'],['price','予算（任意）','number'],['currency','通貨','select',false,['JPY','EUR','USD','GBP','その他']],['notes','メモ','textarea']]},
    packing:{label:'持ち物',icon:'🧳',check:true,fields:[['title','品名','text',true],['quantity','数量','text'],['group','荷物の種類','select',false,['未分類','機内持込','預け荷物','身につける','その他']],['notes','メモ','textarea']]},
    documents:{label:'書類',icon:'📂',check:true,fields:[['title','書類名','text',true],['date','準備期限（任意）','date'],['place','提出先・用途','text'],['format','形式','select',false,['未指定','原本','コピー','デジタル','原本＋コピー']],['notes','メモ','textarea']]}
  };
  const tripFields=[['title','旅行名','text',true],['start','出発日','date'],['end','帰着日','date']];
  const keys=Object.keys(sections);
  const isObj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
  const dateOK=s=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||s.slice(0,4)==='0000')return false; const d=new Date(s+'T00:00:00Z');return !isNaN(d)&&d.toISOString().slice(0,10)===s;};
  const idOK=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(s);
  function fieldsValid(record,fields){
    for(const [key,label,type,required,choices] of fields){
      const val=record[key];if(typeof val!=='string'||val.length>10000)throw Error(label+'の形式が不正です。');
      if(required&&!val.trim())throw Error(label+'を入力してください。');
      if(val&&type==='date'&&!dateOK(val))throw Error(label+'の日付が不正です。');
      if(val&&type==='time'&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(val))throw Error(label+'の時刻が不正です。');
      if(type==='select'&&!choices.includes(val))throw Error(label+'の選択肢が不正です。');
      if(val&&type==='number'&&(!/^\d+(\.\d{1,2})?$/.test(val)||!Number.isFinite(Number(val))||Number(val)>1e12))throw Error(label+'は0以上、小数2桁以内で入力してください。');
    }
  }
  function validateItem(key,item){
    if(!sections[key]||!isObj(item)||!idOK(item.id)||typeof item.done!=='boolean')throw Error('項目の形式が不正です。');
    fieldsValid(item,sections[key].fields);
    if(key==='events'&&item.time&&item.zone!=='その他・現地時間'&&eventInstant(item.date,item.time,item.zone)===null)throw Error('開始時刻が指定したタイムゾーンに存在しません。');
    if(key==='events'&&item.endDate&&item.endTime&&item.endZone!=='その他・現地時間'&&eventInstant(item.endDate,item.endTime,item.endZone)===null)throw Error('終了時刻が指定したタイムゾーンに存在しません。');
    if(key==='events'&&item.endTime&&!item.endDate)throw Error('終了時刻を入力する場合は終了日も必要です。');
    if(key==='events'&&item.endDate){
      const start=eventInstant(item.date,item.time,item.zone),end=eventInstant(item.endDate,item.endTime,item.endZone);
      if(start!==null&&end!==null&&end<start)throw Error('終了時刻は開始時刻以降にしてください。');
      if(start===null||end===null){if(item.zone===item.endZone&&item.endDate<item.date)throw Error('終了日は開始日以降にしてください。');}
    }
    if(key==='stays'&&item.endDate&&item.endDate<item.date)throw Error('チェックアウト日はチェックイン日以降にしてください。');
    return item;
  }
  function validateTrip(trip){
    if(!isObj(trip)||!idOK(trip.id)||!isObj(trip.items))throw Error('旅行データの形式が不正です。');
    fieldsValid(trip,tripFields);if(trip.start&&trip.end&&trip.end<trip.start)throw Error('帰着日は出発日以降にしてください。');
    for(const key of keys){const a=trip.items[key];if(!Array.isArray(a))throw Error('リストの形式が不正です。');const ids=new Set();for(const item of a){validateItem(key,item);if(ids.has(item.id))throw Error('項目IDが重複しています。');ids.add(item.id);}}
    return trip;
  }
  function validateState(s){
    if(!isObj(s)||s.version!==1||!Array.isArray(s.trips))throw Error('対応していないバックアップ形式です。');
    const ids=new Set();for(const t of s.trips){validateTrip(t);if(ids.has(t.id))throw Error('旅行IDが重複しています。');ids.add(t.id);}
    if(s.trips.length?!ids.has(s.activeTripId):s.activeTripId!==null)throw Error('選択中の旅行IDが不正です。');return s;
  }
  const blankState=()=>({version:1,activeTripId:null,trips:[]});
  const uid=()=>globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const createTrip=(values,id=uid())=>validateTrip({id,...values,items:Object.fromEntries(keys.map(k=>[k,[]]))});
  const activeTrip=s=>s.trips.find(t=>t.id===s.activeTripId)||null;
  const clone=s=>JSON.parse(JSON.stringify(s));
  function eventInstant(date,time,zone){
    if(!date||!time||zone==='その他・現地時間')return null;
    try{const target=Date.parse(date+'T'+time+':00Z');let guess=target;const fmt=new Intl.DateTimeFormat('en-GB',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
      for(let i=0;i<4;i++){const p=Object.fromEntries(fmt.formatToParts(new Date(guess)).map(x=>[x.type,x.value]));const shown=Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:00Z`);if(shown===target)return guess;guess+=target-shown;}return null;
    }catch{return null;}
  }
  function sorted(key,items){
    // Date-only and unknown-zone events are sorted by calendar date, with timed events
    // converted to UTC for the comparison when their zone is known.
    const sortTime=x=>eventInstant(x.date,x.time,x.zone)??Date.parse((x.date||'9999-12-31')+'T'+(x.time||'00:00')+':00Z');
    return [...items].sort((a,b)=>{if(sections[key].check&&a.done!==b.done)return Number(a.done)-Number(b.done);if(key==='events')return sortTime(a)-sortTime(b);if(['stays','tasks','documents'].includes(key))return (a.date||'9999').localeCompare(b.date||'9999');return 0;});
  }
  function progress(items){return {done:items.filter(i=>i.done).length,total:items.length};}
  function dayDiff(date,now=new Date()){if(!date)return null;const local=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');return Math.round((Date.parse(date+'T00:00:00Z')-Date.parse(local+'T00:00:00Z'))/86400000);}
  const api={sections,keys,tripFields,validateItem,validateTrip,validateState,blankState,uid,createTrip,activeTrip,clone,eventInstant,sorted,progress,dayDiff};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.HTM=api;
})(globalThis);
