const $=id=>document.getElementById(id),KEY='xmas-raffle';
const blank=(n='',p='')=>({names:n,prizes:p,winners:[],absent:[]});
let db,busy=false,last=null;
db={title:'GARCIAssemble Raffle',current:0,years:{}};db=normalize(db);
const cur=()=>db.years[db.current];

const host=document.body.dataset.page==='host';
const sb=supabase.createClient(SUPABASE_URL,SUPABASE_KEY);
let ver=-1,saving=false,dirty=false;
function normalize(d){if(!d||!d.years)d={title:'GARCIAssemble Raffle',years:{}};
const y=new Date().getFullYear(),k=Object.keys(d.years).map(Number);
if(!d.years[y])d.years[y]=blank(k.length?d.years[Math.max(...k)].names:'');d.current=y;return d}
async function save(){if(!host)return;dirty=true;if(saving)return;saving=true;
while(dirty){dirty=false;
const {data,error}=await sb.from('raffle').update({data:db,version:ver+1}).eq('id',1).eq('version',ver).select();
if(error){$('msg').textContent='Not saved. Check the internet connection.';break}
if(!data.length){saving=dirty=false;ver=-1;await pull();$('msg').textContent='Another host saved first, so your last change was not kept.';return}
ver++}saving=false}
function apply(row){if(!row||busy||saving||row.version<=ver)return;const had=ver<0?null:cur().winners.length;ver=row.version;db=normalize(row.data);if(!host)cur().winners=cur().winners.slice(0,cur().revealed||0);
$('names').value=cur().names;$('prizes').value=cur().prizes;last=null;render();if(!host&&had!==null)announce(had)}
let spotTimer;
function announce(had){const w=cur().winners,n=w.length;if(n===had)return;
document.querySelector('.spot')?.remove();clearTimeout(spotTimer);
if(n<had||pool().length===1)return;
const x=w[n-1],d=document.createElement('div');d.className='spot';d.setAttribute('role','status');
const box=document.createElement('div');
for(const [tag,t] of [['small',x.auto?'Grand winner':'Winner'],['strong',x.name],['span',x.prize||'']]){const e=document.createElement(tag);e.textContent=t;box.append(e)}
d.append(box);d.onclick=()=>d.remove();document.body.append(d);spotTimer=setTimeout(()=>d.remove(),8000)}
async function pull(){const {data}=await sb.from('raffle').select('data,version').eq('id',1).single();apply(data)}
function login(msg){const d=document.createElement('dialog');d.className='login';
d.innerHTML='<h2>Host login</h2><button>Sign in with Google</button><p role="alert"></p>';
d.querySelector('p').textContent=msg||'';
document.body.append(d);d.oncancel=e=>e.preventDefault();d.showModal();
d.querySelector('button').onclick=async()=>{
const {error}=await sb.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+location.pathname,queryParams:{prompt:'select_account'}}});
if(error)d.querySelector('p').textContent=error.message}}
async function start(){if(host){const failed=new URLSearchParams(location.hash.slice(1)).get('error_description')||new URLSearchParams(location.search).get('error_description');
const {data}=await sb.auth.getSession();
if(!data.session){login(failed);await new Promise(()=>{})}
const {data:rows,error}=await sb.from('hosts').select('email');
if(error||!rows.length){await sb.auth.signOut();login(error?'Could not check host access. Refresh and try again.':data.session.user.email+' is not an approved host.');await new Promise(()=>{})}}
$('heading').innerHTML='<img src="GAPB26.png" alt="GARCIAssemble Raffle">';
$('draw').parentElement.insertAdjacentHTML('beforebegin','<div id="next"></div>');
for(const h of document.querySelectorAll('h2')){const t={'Still in the running':'Standing Strong','Prizes left':'Remaining Prizes'}[h.textContent];if(t)h.textContent=t}
$('reset').textContent='Reset';
if(!host)document.body.insertAdjacentHTML('afterbegin','<div id="banner" role="status" hidden></div>');
clear();await pull();
sb.channel('raffle').on('postgres_changes',{event:'*',schema:'public',table:'raffle'},p=>apply(p.new)).subscribe(x=>{if(x==='SUBSCRIBED')pull()});
setInterval(pull,10000)}
const lines=s=>s.split('\n').map(x=>x.trim()).filter(Boolean);
function pool(){const p=lines(cur().names);for(const n of [...cur().winners.map(w=>w.name),...cur().absent]){const i=p.indexOf(n);if(i>-1)p.splice(i,1)}return p}
function nextPrize(){const s=lines(cur().prizes).flatMap(l=>{const m=l.match(/^(.*?)\s+[x×]\s*(\d+)$/i);return Array(m?+m[2]:1).fill(m?m[1]:l)});return s[pool().length-1]||''}
const PLACES=['🥇 Gold','🥈 Silver','🥉 Bronze','4th place','5th place'];
function render(){
const p=pool(),z=nextPrize();
$('count').textContent=p.length+' still in the draw';
$('prize').textContent=p.length?(PLACES[p.length-1]||'Now drawing')+(z?': '+z:''):cur().winners.length?'Everyone has been drawn. Merry Christmas!':'Add your participants below';
$('draw').disabled=busy||!p.length;
$('absent').hidden=busy||last===null;
$('list').replaceChildren(...ranked().map((w,i)=>{const li=document.createElement('li'),n=p.length+i+1;li.append(w.name);if(w.prize){const b=document.createElement('span');b.textContent=w.prize;li.append(b)}li.dataset.n=n;if(n<=5)li.className='r'+n;return li}));
const chips=(id,a,empty)=>$(id).replaceChildren(...(a.length?a:[empty]).map(t=>{const li=document.createElement('li');li.textContent=t;return li}));
chips('left',p,'No one left');$('leftcount').textContent=p.length+(p.length===1?' person':' people')+' yet to win';
const slots=lines(cur().prizes).flatMap(l=>{const m=l.match(/^(.*?)\s+[x×]\s*(\d+)$/i);return Array(m?+m[2]:1).fill(m?m[1]:l)});
const open=slots.slice(0,p.length);
chips('prizesleft',[...open].reverse(),'No prizes left');
if(open.length)[...$('prizesleft').children].forEach((li,i)=>li.dataset.n=open.length-i);
const people=lines(cur().names).length,diff=people-slots.length;
$('warn').hidden=!diff;
if(diff){$('warn').textContent='⚠️ '+people+' participants but '+slots.length+' prizes. '+(diff>0?'Add '+diff+' more prize(s) or remove '+diff+' name(s).':'Add '+-diff+' more name(s) or remove '+-diff+' prize(s).');$('draw').disabled=true}
$('next').textContent=p.length&&z?(busy?'Now drawing: ':'Next prize: ')+z:'';
if(document.activeElement!==$('names'))$('names').value=p.join('\n');
const banner=$('banner');if(banner){banner.hidden=!lines(cur().names).length;banner.textContent=p.length?(z?'Next prize: '+z:'Next draw coming up'):'All prizes have been drawn'}
$('prizesleft').parentElement.querySelector('h2').textContent=open.length+(open.length===1?' Remaining Prize':' Remaining Prizes');
$('left').parentElement.querySelector('h2').textContent=p.length+' Still Standing Strong';
const rev=host&&!p.length&&cur().winners.length>(cur().revealed||0);
$('draw').textContent=rev?'Reveal last winner':'Draw winner';if(rev)$('draw').disabled=busy;
for(const id of ['reset','names','prizes','shuffle'])$(id).disabled=busy}
function ranked(){return [...cur().winners].reverse()}
function magic(){
const row=$('list').firstElementChild;if(row)row.animate([{transform:'translateX(-100%) scale(.8)',opacity:0,filter:'brightness(2)'},{transform:'scale(1.06)',opacity:1,filter:'brightness(1.5)',boxShadow:'0 0 1.5rem .4rem #f2c14e',offset:.5},{transform:'none',filter:'none',boxShadow:'0 0 0 0 transparent'}],{duration:1400,easing:'ease-out'});
for(const id of ['left','prizesleft','list']){const el=$(id);el.animate([{boxShadow:'0 0 0 0 transparent'},{boxShadow:'0 0 1.8rem .5rem #f2c14e',offset:.35},{boxShadow:'0 0 0 0 transparent'}],{duration:1600});
[...el.children].slice(0,12).forEach((li,i)=>li.animate([{opacity:.2,transform:'translateY(.5rem)'},{opacity:1,transform:'none'}],{duration:400,delay:i*60,fill:'backwards'}));
const r=el.getBoundingClientRect();for(let i=0;i<14;i++){const s=document.createElement('span');s.textContent=['✨','⭐','✦'][i%3];s.setAttribute('aria-hidden','true');
s.style.cssText='position:fixed;pointer-events:none;z-index:9;color:#f2c14e;left:'+(r.left+Math.random()*r.width*.9)+'px;top:'+(r.top+Math.random()*Math.min(r.height,240))+'px';document.body.append(s);
s.animate([{opacity:0,transform:'scale(.2)'},{opacity:1,transform:'scale(1.4) rotate(90deg)',offset:.4},{opacity:0,transform:'translateY(-2.5rem) scale(.4) rotate(180deg)'}],{duration:900+Math.random()*600,delay:Math.random()*500,fill:'both'}).onfinish=()=>s.remove()}}}
function rand(n){const a=new Uint32Array(1),lim=4294967296-4294967296%n;do crypto.getRandomValues(a);while(a[0]>=lim);return a[0]%n}
function draw(){const p=pool(),z=nextPrize();if($('draw').disabled)return;
if(!p.length){if(cur().winners.length>(cur().revealed||0)){cur().revealed=(cur().revealed||0)+1;save();render()}return}
cur().revealed=cur().winners.length;save();
const win=p[rand(p.length)],quick=matchMedia('(prefers-reduced-motion:reduce)').matches;
busy=true;last=null;render();$('stage').classList.add('spin');
const items=['⚡',...Array.from({length:45},()=>p[rand(p.length)]),win,p[rand(p.length)]];
const strip=reel(items),end='translateY('+(-(items.length-3)*1.4)+'em)';
strip.style.transform=end;
strip.animate([{transform:'translateY(0)'},{transform:end}],{duration:5000,easing:'cubic-bezier(.12,.65,.12,1)'}).onfinish=()=>{cur().winners.push({name:win,prize:z});last=win;busy=false;save();render();$('prize').textContent='🎉 '+win+(z?' wins '+z:' is drawn');$('stage').classList.remove('spin');if(!quick)magic();if(!quick)[0,450,900].forEach(t=>setTimeout(sparks,t));
if(p.length===2){busy=true;const t=$('prize').textContent;render();$('prize').textContent=t;setTimeout(crown,2500)}}}
function crown(){const champ=pool()[0],z=nextPrize();busy=false;
if(champ){cur().winners.push({name:champ,prize:z,auto:true});save()}
render();if(!champ)return;reel(['⚡',champ,'💥']);
$('prize').textContent='🏆 Grand winner: '+champ+(z?' wins '+z:'');
if(!matchMedia('(prefers-reduced-motion:reduce)').matches){magic();[0,450,900,1350].forEach(t=>setTimeout(sparks,t))}}
function sparks(){const box=$('stage'),x=20+Math.random()*60,y=25+Math.random()*50;
for(let i=0;i<36;i++){const s=document.createElement('i');s.className='spark';s.style.cssText='left:'+x+'%;top:'+y+'%;background:'+['#f0b44c','#fff','#f3d9a4','#c08a4a'][i%4];box.append(s);
const a=i*10,d=80+Math.random()*180;
s.animate([{transform:'rotate('+a+'deg) translateY(0)',opacity:1},{transform:'rotate('+a+'deg) translateY(-'+d+'px) scaleY(.2)',opacity:0}],{duration:900+Math.random()*500,easing:'cubic-bezier(.1,.7,.3,1)',fill:'forwards'}).onfinish=()=>s.remove()}}
function reel(items){const s=document.createElement('div');s.append(...items.map(t=>{const d=document.createElement('div');d.className='row';d.textContent=t;return d}));$('name').replaceChildren(s);return s}
$('draw').onclick=draw;
let pending;
function ask(q,text,yes,act){$('q').textContent=q;$('confirm').querySelector('p').textContent=text;$('yes').textContent=yes;pending=act;$('confirm').showModal()}
$('absent').onclick=()=>ask('R u sure '+last+' is not here?',last+' will be removed and another name drawn.','Yes, redraw',()=>{let w=cur().winners.pop();if(w.auto)w=cur().winners.pop();cur().absent.push(w.name);last=null;save();render();draw()});
function clear(){last=null;reel(['⚡','Ready?','💥']);$('msg').textContent=''}
function load(){$('names').value=cur().names;$('prizes').value=cur().prizes;clear();render()}
for(const id of ['names','prizes'])$(id).oninput=e=>{cur()[id]=id==='names'?[e.target.value,...cur().winners.map(w=>w.name),...cur().absent].join('\n'):e.target.value;save();render()};
$('shuffle').onclick=()=>{const a=lines(cur().names);for(let i=a.length-1;i>0;i--){const j=rand(i+1);[a[i],a[j]]=[a[j],a[i]]}cur().names=$('names').value=a.join('\n');save();render();$('msg').textContent='Names shuffled.'};
$('reset').onclick=()=>ask('R u sure you want to reset?','This clears all of this year’s winners.','Yes, reset',()=>{cur().winners=[];cur().absent=[];save();load()});
$('no').onclick=()=>$('confirm').close();
$('yes').onclick=()=>{$('confirm').close();pending()};
$('copy').onclick=async()=>{const t=ranked().map(w=>w.name+(w.prize?' - '+w.prize:'')).join('\n');
if(!t){$('msg').textContent='No winners yet.';return}
try{await navigator.clipboard.writeText(t);$('msg').textContent='Winners copied.'}catch(e){$('msg').textContent='Could not copy. Select the list below instead.'}};
$('full').onclick=()=>{const r=$('stage').requestFullscreen?.();if(r)r.catch(()=>$('msg').textContent='Full screen is not available here.');else $('msg').textContent='Full screen is not available here.'};
(async()=>{await start();
$('excel').hidden=false;
$('excel').onclick=async()=>{try{
const slots=lines(cur().prizes).flatMap(l=>{const m=l.match(/^(.*?)\s+[x×]\s*(\d+)$/i);return Array(m?+m[2]:1).fill(m?m[1]:l)});
const left=pool().length,won=ranked(),total=Math.max(left+won.length,slots.length);
const wb=new ExcelJS.Workbook(),ws=wb.addWorksheet('Raffle '+db.current);
ws.columns=[{header:'RANK',width:8},{header:'PRIZE',width:70},{header:'WINNER',width:30}];
for(let r=1;r<=total;r++){const w=won[r-left-1];ws.addRow([r,w?w.prize:slots[r-1]||'',w?w.name:''])}
ws.eachRow((row,n)=>{for(let c=1;c<=3;c++){const cell=row.getCell(c),line={style:'thin'};
cell.border={top:line,left:line,bottom:line,right:line};cell.alignment={horizontal:'center',vertical:'middle',wrapText:true};
if(n===1)cell.font={bold:true};else if(n<=6)cell.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FFFFD966'}}}});
const link=document.createElement('a');link.download='raffle-'+db.current+'.xlsx';link.href=URL.createObjectURL(new Blob([await wb.xlsx.writeBuffer()],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));link.click();
$('msg').textContent='Excel file saved.'}catch(e){$('msg').textContent='The Excel file was not saved.'}}})();

document.head.insertAdjacentHTML("beforeend",'<link rel="icon" type="image/jpeg" href="Avengers%20Logo.jpg">');
