import RFB from './core/rfb.js';
const $ = id => document.getElementById(id);
const target=$('rfb'), status=$('status'), cursor=$('cursor'), screen=$('screen');
let rfb=null, connected=false, point=null, padMode=true, mask=0, dragging=false, gesture=null;
let retryTimer=null, retries=0; const MAX_RETRIES=8;
const keys={win:[0xffeb,'MetaLeft'],esc:[0xff1b,'Escape'],tab:[0xff09,'Tab'],enter:[0xff0d,'Enter'],back:[0xff08,'Backspace'],alt:[0xffe9,'AltLeft'],ctrl:[0xffe3,'ControlLeft'],shift:[0xffe1,'ShiftLeft'],space:[32,'Space'],arrowLeft:[0xff51,'ArrowLeft'],arrowUp:[0xff52,'ArrowUp'],arrowDown:[0xff54,'ArrowDown'],arrowRight:[0xff53,'ArrowRight']};
for(const k of 'wasdef') keys[k]=[k.charCodeAt(0),'Key'+k.toUpperCase()];
const held=new Map();
function setStatus(t){status.textContent=t;}
function key(k,down){if(!connected||!keys[k])return;const [sym,code]=keys[k];rfb.sendKey(sym,code,down);}
function press(k){key(k,true);key(k,false);}
function release(){for(const [id,k] of held){key(k,false);held.delete(id);}if(mask){mask=0;mouse();}dragging=false;$('drag').classList.remove('active');gesture=null;}
function connect(manual=false){
 clearTimeout(retryTimer); if(manual) retries=0;
 release();if(rfb){try{rfb.disconnect();}catch{}}
 connected=false;point=null;cursor.style.display='none';target.replaceChildren();setStatus('جاري الاتصال بالويندوز…');
 const ws=new URL('websockify',location.href);ws.protocol=location.protocol==='https:'?'wss:':'ws:';
 const instance=new RFB(target,ws.href);rfb=instance;instance.scaleViewport=true;instance.resizeSession=false;instance.clipViewport=false;instance.qualityLevel=5;instance.compressionLevel=6;
 instance.addEventListener('connect',()=>{if(rfb!==instance)return;connected=true;retries=0;clearTimeout(retryTimer);setStatus('متصل');});
 instance.addEventListener('disconnect',e=>{if(rfb!==instance)return;connected=false;held.clear();mask=0;dragging=false;$('drag').classList.remove('active');if(retries<MAX_RETRIES&&!document.hidden){retries++;const delay=Math.min(15000,2000*retries);setStatus('ويندوز غير جاهز — إعادة اتصال '+retries+'/'+MAX_RETRIES+' خلال '+Math.round(delay/1000)+' ث');retryTimer=setTimeout(()=>connect(false),delay);}else setStatus('تعذر الاتصال — تأكد من إقلاع ويندوز على 8006 ثم اضغط اتصال');});
 instance.addEventListener('credentialsrequired',()=>{const password=prompt('كلمة مرور VNC');if(password!==null)instance.sendCredentials({password});else instance.disconnect();});
 instance.addEventListener('securityfailure',()=>setStatus('فشل التحقق من الاتصال'));
}
function canvas(){return target.querySelector('canvas');}
function bounds(){const c=canvas();return c&&c.width&&c.height?c:null;}
function mouse(extra=0){
 if(!connected)return;const c=bounds();if(!c)return;
 if(!point)point={x:c.width/2,y:c.height/2};point.x=Math.round(Math.max(0,Math.min(c.width-1,point.x)));point.y=Math.round(Math.max(0,Math.min(c.height-1,point.y)));
 // noVNC's documented keyboard API has no public pointer method. Its RFB message helper in bookworm's noVNC sends framebuffer coordinates.
 if(typeof RFB.messages?.pointerEvent!=='function'||!rfb._sock){setStatus('لوحة الماوس غير متوافقة؛ استخدم اللمس المباشر');return;}
 RFB.messages.pointerEvent(rfb._sock,point.x,point.y,mask|extra);
 const r=c.getBoundingClientRect(),s=screen.getBoundingClientRect();
 cursor.style.left=(r.left-s.left+point.x*r.width/c.width)+'px';cursor.style.top=(r.top-s.top+point.y*r.height/c.height)+'px';cursor.style.display=padMode?'block':'none';
}
function click(button){if(!connected)return;mouse(button);mouse();}
function wheel(bit){mouse(bit);mouse();}
function toggleMode(value){padMode=value;$('mode').classList.toggle('active',value);$('direct').classList.toggle('active',!value);$('pad').classList.toggle('hidden',!value);cursor.style.display='none';}
$('mode').onclick=()=>toggleMode(true);$('direct').onclick=()=>toggleMode(false);
target.addEventListener('pointerdown',e=>{const c=bounds();if(!c)return;const r=c.getBoundingClientRect();point={x:(e.clientX-r.left)*c.width/r.width,y:(e.clientY-r.top)*c.height/r.height};},true);
target.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse')return;const c=bounds();if(!c)return;const r=c.getBoundingClientRect();point={x:(e.clientX-r.left)*c.width/r.width,y:(e.clientY-r.top)*c.height/r.height};},true);
const pad=$('pad');
pad.addEventListener('pointerdown',e=>{e.preventDefault();if(gesture)return;gesture={id:e.pointerId,x:e.clientX,y:e.clientY,dist:0,time:performance.now()};pad.setPointerCapture(e.pointerId);});
function move(e){if(!gesture||e.pointerId!==gesture.id)return;const c=bounds();if(!c)return;const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;gesture.dist+=Math.hypot(dx,dy);gesture.x=e.clientX;gesture.y=e.clientY;if(!point)point={x:c.width/2,y:c.height/2};const scale=c.width/Math.max(c.getBoundingClientRect().width,1)*Number($('speed').value);point.x+=dx*scale;point.y+=dy*scale;mouse();}
pad.addEventListener('pointermove',move);
pad.addEventListener('pointerup',e=>{if(!gesture||gesture.id!==e.pointerId)return;const g=gesture;gesture=null;if(g.dist<8&&performance.now()-g.time<300&&!dragging)click(1);});
pad.addEventListener('pointercancel',()=>gesture=null);
$('left').onclick=()=>click(1);$('right').onclick=()=>click(4);$('up').onclick=()=>wheel(8);$('down').onclick=()=>wheel(16);
$('drag').onclick=()=>{dragging=!dragging;mask=dragging?1:0;$('drag').classList.toggle('active',dragging);mouse();};
document.querySelectorAll('[data-key]').forEach(b=>b.onclick=()=>press(b.dataset.key));
document.querySelectorAll('[data-combo]').forEach(b=>b.onclick=()=>{const [a,z]=b.dataset.combo.split('-');key(a,true);press(z);key(a,false);});
document.querySelectorAll('[data-hold]').forEach(b=>{b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);held.set(e.pointerId,b.dataset.hold);key(b.dataset.hold,true);};const stop=e=>{const k=held.get(e.pointerId);if(k){key(k,false);held.delete(e.pointerId);}};b.onpointerup=stop;b.onpointercancel=stop;b.onlostpointercapture=stop;});
window.addEventListener('blur',release);document.addEventListener('visibilitychange',()=>{if(document.hidden)release();});
// Text is sent as physical key presses (plus Shift), because QEMU ignores the shift state implied by a keysym.
const US={},AR={};
function layout(map,rows){for(const [codes,plain,shifted] of rows)codes.forEach((c,i)=>{if(plain[i]&&plain[i]!=='\0')map[plain[i]]??=[c,false];if(shifted[i]&&shifted[i]!=='\0')map[shifted[i]]??=[c,true];});}
const letters=s=>[...s].map(c=>'Key'+c);
const DIGITS=[...'1234567890'].map(d=>'Digit'+d).concat('Minus','Equal');
const TOP=[...letters('QWERTYUIOP'),'BracketLeft','BracketRight'],HOME=[...letters('ASDFGHJKL'),'Semicolon','Quote'],BOTTOM=[...letters('ZXCVBNM'),'Comma','Period','Slash'],EDGE=['Backquote','Backslash'];
layout(US,[[DIGITS,'1234567890-=','!@#$%^&*()_+'],[TOP,'qwertyuiop[]','QWERTYUIOP{}'],[HOME,"asdfghjkl;'",'ASDFGHJKL:"'],[BOTTOM,'zxcvbnm,./','ZXCVBNM<>?'],[EDGE,'`\\','~|']]);
// Windows "Arabic (101)" layout. \0 marks keys that produce a two-letter ligature.
layout(AR,[[DIGITS,'1234567890-=','!@#$%^&*)(_+'],[TOP,'ضصثقفغعهخحجد','\u064e\u064b\u064f\u064c\0إ`÷×؛<>'],[HOME,'شسيبلاتنمكط','\u0650\u064d][\0أـ،/:"'],[BOTTOM,'ئءؤر\0ىةوزظ',"~\u0652}{\0آ',.؟"],[EDGE,'ذ\\','\u0651|']]);
[...'٠١٢٣٤٥٦٧٨٩'].forEach((c,i)=>AR[c]=['Digit'+i,false]);
for(const m of [US,AR]){m[' ']=['Space',false];m['\n']=['Enter',false];m['\t']=['Tab',false];}
const SPECIAL={'\n':0xff0d,'\t':0xff09};
const USCHAR=Object.fromEntries(Object.entries(US).map(([ch,[code,shift]])=>[code+shift,ch]));
let sending=false;
async function sendText(){
 if(!connected||sending)return;const input=$('typing'),chars=[...input.value];if(!chars.length)return;
 const arabic=/[\u0600-\u06ff]/.test(input.value),map=arabic?AR:US,instance=rfb;let skipped=0,i=0;
 sending=true;$('send').disabled=true;
 try{for(;i<chars.length;i++){
  if(!connected||rfb!==instance)break;
  const hit=map[chars[i]];if(!hit){skipped++;continue;}
  const [code,shift]=hit,ch=USCHAR[code+shift],sym=SPECIAL[ch]??ch.charCodeAt(0);
  if(shift)key('shift',true);rfb.sendKey(sym,code,true);rfb.sendKey(sym,code,false);if(shift)key('shift',false);
  await new Promise(r=>setTimeout(r,15));
 }}finally{sending=false;$('send').disabled=false;}
 input.value=chars.slice(i).join('');input.focus();
 if(!connected)return;
 if(skipped)setStatus('متصل — '+skipped+' حرف لا يمكن كتابته'+(arabic?' (أرسل العربي والإنجليزي كل واحد لوحده)':''));
 else setStatus(arabic?'متصل — العربي يحتاج لغة ويندوز Arabic (101)':'متصل');
}
$('send').onclick=sendText;$('typing').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();sendText();}};
$('toggle').onclick=()=>$('game').classList.toggle('hidden');
$('reconnect').onclick=()=>connect(true);
$('full').onclick=()=>{const yes=document.body.classList.toggle('fullscreen');$('full').textContent=yes?'إظهار الأزرار':'ملء الشاشة';};
connect(false);
