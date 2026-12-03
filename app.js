window.kakeiboAppStarted=true;
const SUPABASE_URL='https://cfenwazsaungsurltdjw.supabase.co';
const SUPABASE_KEY='sb_publishable_kWQWtjBz_k768WxDQgDGiA_L1YEUr62';
const dbClient=window.kakeiboSupabase||window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY);
const budgets={'食費':35000,'日用品':5000,'娯楽':5000},key='simple_kakeibo_v1';
let items=[],currentUser=null,shown=new Date();shown=new Date(shown.getFullYear(),shown.getMonth(),1);
const yen=n=>'¥'+Number(n).toLocaleString('ja-JP'),pad=n=>String(n).padStart(2,'0');
const today=()=>{let d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())};
const monthKey=d=>d.getFullYear()+'-'+pad(d.getMonth()+1);
const localItems=()=>{try{let v=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(v)?v.map(x=>({...x,category:x.category==='娯楽・交際費'?'娯楽':x.category})):[]}catch{return []}};
const saveLocal=()=>localStorage.setItem(key,JSON.stringify(items));
const monthItems=()=>items.filter(x=>x.date?.slice(0,7)===monthKey(shown)).sort((a,b)=>b.date.localeCompare(a.date)||b.created-a.created);
const authMessage=t=>{const el=document.getElementById('authMessage');if(el)el.textContent=t||''};
window.createAccount=async()=>{try{authMessage('アカウントを作成しています…');const email=document.getElementById('authEmail').value.trim(),password=document.getElementById('authPassword').value;if(!email||password.length<8){authMessage('メールアドレスを入力し、パスワードは8文字以上にしてください。');return}const {data,error}=await dbClient.auth.signUp({email,password,options:{emailRedirectTo:location.origin+location.pathname}});if(error)authMessage('登録できませんでした：'+error.message);else if(data.session)authMessage('アカウントを作成しました。ログイン状態です。');else authMessage('確認メールを送信しました。メール内のリンクを開いてからログインしてください。')}catch(err){authMessage('登録処理でエラーが発生しました：'+err.message)}};
function showApp(user){currentUser=user;document.getElementById('authScreen').hidden=!!user;document.getElementById('appShell').hidden=!user;document.getElementById('accountEmail').textContent=user?.email||''}
window.kakeiboShowApp=showApp;
window.kakeiboLoadCloud=loadCloud;
async function loadCloud(){
 const {data,error}=await dbClient.from('expenses').select('id,date,category,amount,memo,created').order('date',{ascending:false});
 if(error)throw error;
 const legacy=(data||[]).filter(x=>x.category==='娯楽・交際費');
 const cloud=(data||[]).map(x=>({...x,category:x.category==='娯楽・交際費'?'娯楽':x.category,amount:Number(x.amount),created:Number(x.created)}));
 if(legacy.length){const {error:migrateErr}=await dbClient.from('expenses').upsert(legacy.map(x=>({user_id:currentUser.id,id:String(x.id),date:x.date,category:'娯楽',amount:Number(x.amount),memo:x.memo||'',created:Number(x.created)})),{onConflict:'user_id,id'});if(migrateErr)throw migrateErr;}
 const owner=localStorage.getItem('simple_kakeibo_owner');
 const local=(owner&&owner!==currentUser.id)?[]:localItems();
 if(cloud.length===0&&local.length>0){
  const yes=confirm('この端末に保存されている支出 '+local.length+' 件をオンライン家計簿に移行しますか？\n「OK」でアップロード、「キャンセル」でオンライン側の記録を使います。');
  if(yes){
   const rows=local.map(x=>({user_id:currentUser.id,id:String(x.id),date:x.date,category:x.category,amount:Number(x.amount),memo:x.memo||'',created:Number(x.created)||Date.now()}));
   const {error:upErr}=await dbClient.from('expenses').upsert(rows,{onConflict:'user_id,id'});
   if(upErr)throw upErr;
   items=local;
  }else {items=local;render();return;}
 }else items=cloud;
 localStorage.setItem('simple_kakeibo_owner',currentUser.id);
 saveLocal();render();
}
async function syncUpsert(x){
 const {error}=await dbClient.from('expenses').upsert({user_id:currentUser.id,id:String(x.id),date:x.date,category:x.category,amount:Number(x.amount),memo:x.memo||'',created:Number(x.created)||Date.now()},{onConflict:'user_id,id'});
 if(error)throw error;
}
async function syncDelete(id){const {error}=await dbClient.from('expenses').delete().eq('id',String(id));if(error)throw error}
function render(){
 const list=monthItems(),sum=list.reduce((a,x)=>a+Number(x.amount),0),total=45000;
 document.getElementById('month').textContent=shown.getFullYear()+'年'+(shown.getMonth()+1)+'月';
 document.getElementById('remain').textContent=yen(total-sum);document.getElementById('spent').textContent=yen(sum);document.getElementById('count').textContent=list.length+'件';
 const categoryTotals=Object.keys(budgets).map(c=>({name:c,value:list.filter(x=>x.category===c).reduce((a,x)=>a+Number(x.amount),0)}));
 document.getElementById('summary').innerHTML=Object.entries(budgets).map(([c,b])=>{const u=categoryTotals.find(x=>x.name===c).value,p=Math.min(100,Math.max(0,u/b*100));return '<div class="cat"><div style="display:flex;justify-content:space-between"><b>'+c+'</b><b>'+yen(b-u)+'</b></div><div class="muted">'+yen(u)+' 使用 ／ 予算 '+yen(b)+'</div><div class="bar '+(u>b?'over':'')+'"><span style="width:'+p+'%"></span></div></div>'}).join('');
 const shades=['#111111','#666666','#aaaaaa'];let angle=0;
 const segments=categoryTotals.filter(x=>x.value>0).map(x=>{const s=angle;angle+=sum?x.value/sum*360:0;return shades[Object.keys(budgets).indexOf(x.name)]+' '+s+'deg '+angle+'deg'});
 document.getElementById('chart').innerHTML=sum?'<div class="chart-layout"><div class="pie" style="background:conic-gradient('+segments.join(',')+')"><div class="pie-center">'+yen(sum)+'<small>今月の支出</small></div></div><div class="legend">'+categoryTotals.map((x,i)=>'<div class="legend-item"><span class="swatch" style="background:'+shades[i]+'"></span><span>'+x.name+'</span><b>'+yen(x.value)+' ('+(x.value/sum*100).toFixed(1)+'%)</b></div>').join('')+'</div></div>':'<div class="empty">この月の支出はまだありません。支出を記録するとグラフが表示されます。</div>';
 document.getElementById('history').innerHTML=list.length?list.map(x=>'<div class="entry"><div class="info"><b>'+esc(x.memo||x.category)+'</b><span class="muted">'+x.date+' ・ '+x.category+'</span></div><b>'+yen(x.amount)+'</b><button class="btn secondary" data-id="'+esc(x.id)+'">編集</button></div>').join(''):'<div class="empty">この月の支出はまだありません。</div>';
 document.querySelectorAll('[data-id]').forEach(b=>b.onclick=()=>edit(b.dataset.id));
}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function openForm(x){document.getElementById('form').reset();document.getElementById('id').value=x?.id||'';document.getElementById('date').value=x?.date||today();document.getElementById('category').value=x?.category||'食費';document.getElementById('amount').value=x?.amount||'';document.getElementById('memo').value=x?.memo||'';document.getElementById('formtitle').textContent=x?'支出を編集':'支出を記録';document.getElementById('delete').hidden=!x;document.getElementById('modal').classList.add('open')}
function edit(id){const x=items.find(v=>String(v.id)===String(id));if(x)openForm(x)}
document.getElementById('add').onclick=()=>openForm();
document.getElementById('close').onclick=()=>document.getElementById('modal').classList.remove('open');
document.getElementById('modal').onclick=e=>{if(e.target.id==='modal')e.currentTarget.classList.remove('open')};
document.getElementById('prev').onclick=()=>{shown.setMonth(shown.getMonth()-1);render()};
document.getElementById('next').onclick=()=>{shown.setMonth(shown.getMonth()+1);render()};
document.getElementById('form').onsubmit=async e=>{e.preventDefault();const id=document.getElementById('id').value,x={id:id||'e'+Date.now()+Math.random().toString(16).slice(2),date:document.getElementById('date').value,category:document.getElementById('category').value,amount:Number(document.getElementById('amount').value),memo:document.getElementById('memo').value.trim(),created:Date.now()};if(!x.date||x.amount<1)return;try{await syncUpsert(x);if(id){const i=items.findIndex(v=>String(v.id)===String(id));if(i>=0)items[i]=x}else items.push(x);saveLocal();document.getElementById('modal').classList.remove('open');render()}catch(err){alert('オンライン保存に失敗しました。'+err.message)}};
document.getElementById('delete').onclick=async()=>{const id=document.getElementById('id').value;if(id&&confirm('この支出を削除しますか？'))try{await syncDelete(id);items=items.filter(x=>String(x.id)!==String(id));saveLocal();document.getElementById('modal').classList.remove('open');render()}catch(err){alert('オンライン削除に失敗しました。'+err.message)}};
document.getElementById('export').onclick=()=>{const a=document.createElement('a'),u=URL.createObjectURL(new Blob([JSON.stringify({app:'かんたん家計簿',version:1,entries:items},null,2)],{type:'application/json'}));a.href=u;a.download='家計簿バックアップ_'+today()+'.json';a.click();URL.revokeObjectURL(u)};
document.getElementById('import').onclick=()=>document.getElementById('file').click();
document.getElementById('file').onchange=async e=>{try{const o=JSON.parse(await e.target.files[0].text()),v=Array.isArray(o)?o:o.entries;if(!Array.isArray(v)||!v.every(x=>x&&typeof x.date==='string'&&(budgets[x.category]||x.category==='娯楽・交際費')&&Number(x.amount)>0))throw new Error('ファイル形式が違います');const migrated=v.map(x=>({...x,category:x.category==='娯楽・交際費'?'娯楽':x.category}));const rows=migrated.map(x=>({user_id:currentUser.id,id:String(x.id),date:x.date,category:x.category,amount:Number(x.amount),memo:x.memo||'',created:Number(x.created)||Date.now()}));const {error}=await dbClient.from('expenses').upsert(rows,{onConflict:'user_id,id'});if(error)throw error;items=migrated;localStorage.setItem('simple_kakeibo_owner',currentUser.id);saveLocal();render();alert('オンラインに復元しました')}catch(err){alert('バックアップを読み込めませんでした。'+err.message)}e.target.value=''};

document.getElementById('signOut').onclick=async()=>{await dbClient.auth.signOut();items=[];showApp(null);authMessage('ログアウトしました。')};
dbClient.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_IN'&&session?.user){showApp(session.user);Promise.resolve().then(()=>loadCloud()).catch(e=>alert('オンラインデータを読み込めませんでした：'+e.message))}else if(event==='SIGNED_OUT'){items=[];showApp(null)}});
(async()=>{const {data:{session}}=await dbClient.auth.getSession();if(session?.user){showApp(session.user);try{await loadCloud()}catch(e){alert('オンラインデータを読み込めませんでした：'+e.message)}}else showApp(null)})();
window.kakeiboAppReady=true;
