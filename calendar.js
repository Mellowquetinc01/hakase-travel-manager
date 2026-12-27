/* Calendar projection: local calendar dates as entered, without changing stored data. */
(function(root){
  'use strict';
  const kinds=['flights','stays','events','tasks','documents'];
  const DAY=86400000;
  const dateString=d=>d.toISOString().slice(0,10);
  const shiftDay=(date,n)=>dateString(new Date(Date.parse(date+'T00:00:00Z')+n*DAY));
  const today=(now=new Date())=>`${String(now.getFullYear()).padStart(4,'0')}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
  function shiftMonth(month,delta){
    const d=new Date(month+'-01T00:00:00Z');d.setUTCMonth(d.getUTCMonth()+delta);
    if(d.getUTCFullYear()<1||d.getUTCFullYear()>9999)return month;
    return dateString(d).slice(0,7);
  }
  function initialDay(trip,now=new Date()){
    const current=today(now);
    if(trip.start&&current<trip.start)return trip.start;
    if(trip.end&&current>trip.end)return trip.start||trip.end;
    return current;
  }
  function entries(trip,deadlines=false){
    const result=[];
    for(const key of kinds){
      if(!deadlines&&['tasks','documents'].includes(key))continue;
      for(const item of trip.items[key]||[]){
        if(!item.date)continue;
        const end=item.endDate||item.date;
        // Flights crossing the date line can have an earlier arrival calendar date.
        const startDate=item.date<end?item.date:end,endDate=item.date>end?item.date:end;
        result.push({key,item,start:startDate,end:endDate});
      }
    }
    return result.sort((a,b)=>a.start.localeCompare(b.start)||b.end.localeCompare(a.end)||kinds.indexOf(a.key)-kinds.indexOf(b.key)||a.item.id.localeCompare(b.item.id));
  }
  const onDay=(entries,date)=>entries.filter(e=>e.start<=date&&date<=e.end);
  function weeks(month,all,limit=4){
    const first=month+'-01',next=shiftMonth(month,1),last=next===month?month+'-31':shiftDay(next+'-01',-1);
    const firstWeekday=(new Date(first+'T00:00:00Z').getUTCDay()+6)%7;
    const firstMonday=shiftDay(first,-firstWeekday),result=[];
    for(let offset=0;offset<42;offset+=7){
      const days=Array.from({length:7},(_,i)=>shiftDay(firstMonday,offset+i));
      if(days[0]>last)break;
      const lanes=[],hidden=Array(7).fill(0),bars=[];
      for(const entry of all){
        if(entry.end<days[0]||entry.start>days[6])continue;
        const start=days.findIndex(d=>d>=entry.start),end=days.findLastIndex(d=>d<=entry.end);
        let lane=lanes.findIndex(x=>x.every(b=>end<b.start||start>b.end));
        if(lane===-1){lane=lanes.length;lanes.push([]);}
        const bar={entry,start,end,lane,continuesBefore:entry.start<days[0],continuesAfter:entry.end>days[6]};
        lanes[lane].push(bar);
        if(lane<limit)bars.push(bar);else for(let i=start;i<=end;i++)hidden[i]++;
      }
      result.push({days,bars,hidden});
    }
    return result;
  }
  const api={kinds,today,shiftMonth,initialDay,entries,onDay,weeks};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.HTMCalendar=api;
})(globalThis);
