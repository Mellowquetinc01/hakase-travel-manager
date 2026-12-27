/* Explicit service worker update, independent of stored travel data. */
(function(root){
  'use strict';
  function readVersion(worker){
    return new Promise((resolve,reject)=>{
      if(!worker){reject(Error('アプリの準備が完了していません。'));return;}
      const channel=new MessageChannel();
      const finish=(error,value)=>{clearTimeout(timer);channel.port1.close();error?reject(error):resolve(value);};
      const timer=setTimeout(()=>finish(Error('バージョンを確認できませんでした。')),3000);
      channel.port1.onmessage=e=>typeof e.data==='string'&&e.data?finish(null,e.data):finish(Error('バージョン情報が不正です。'));
      try{worker.postMessage({type:'GET_VERSION'},[channel.port2]);}catch(error){finish(error);}
    });
  }
  async function checkUpdate(reg,container,current,{sleep=ms=>new Promise(r=>setTimeout(r,ms)),versionOf=readVersion,attempts=120}={}){
    let candidate=reg.installing||reg.waiting,requested=null;
    const found=()=>{candidate=reg.installing||reg.waiting||candidate;};
    reg.addEventListener('updatefound',found);
    try{
      await reg.update();
      for(let i=0;i<attempts;i++){
        const pending=reg.installing||reg.waiting;
        if(pending)candidate=pending;
        if(!reg.installing&&reg.waiting&&requested!==reg.waiting){
          requested=reg.waiting;requested.postMessage({type:'SKIP_WAITING'});
        }
        if(candidate?.state==='redundant'&&!pending)throw Error('新しいファイルの準備に失敗しました。');
        if(!pending&&container.controller&&(!candidate||container.controller===candidate||(candidate.state==='activated'&&reg.active===container.controller))){
          const version=await versionOf(container.controller);
          return {updated:version!==current,version};
        }
        await sleep(250);
      }
      throw Error('更新の準備が完了しませんでした。もう一度お試しください。');
    }finally{reg.removeEventListener('updatefound',found);}
  }
  const api={checkUpdate,readVersion};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.HTMUpdater=api;
})(globalThis);
