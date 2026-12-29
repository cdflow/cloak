const {app,BrowserWindow,session,ipcMain}=require('electron');
const fs=require('fs'),path=require('path'),os=require('os'),net=require('net'),{spawn,execFile}=require('child_process');
const D=path.join(os.homedir(),'.cloak'),win32=process.platform==='win32';
const bin=path.join(D,'tor','tor',win32?'tor.exe':'tor');
const SOCKS='socks5://127.0.0.1:9250';
let tor=null,proxy=null,armed=false,win;
const anon=new Set();
const S=n=>session.fromPartition(n);
const route=s=>s.setProxy(proxy?{proxyRules:proxy,proxyBypassRules:'<-loopback>'}:{mode:'direct'});
const json=async(n,u)=>{const r=await S(n).fetch(u,{signal:AbortSignal.timeout(30000),cache:'no-store'});if(!r.ok)throw Error('HTTP '+r.status);return r.json()};

function control(commands){
  return new Promise((ok,no)=>{
    const cookie=fs.readFileSync(path.join(D,'data','control_auth_cookie')).toString('hex');
    const c=net.connect(9251,'127.0.0.1');let out='';
    c.setTimeout(10000,()=>c.destroy(Error('Tor не отвечает')));
    c.on('connect',()=>c.write([`AUTHENTICATE ${cookie}`,...commands,'QUIT',''].join('\r\n')));
    c.on('data',d=>out+=d);c.on('end',()=>ok(out));c.on('error',no);
  });
}
async function circuit(){
  const read=async k=>(await control([`GETINFO ${k}`])).split('\r\n').map(l=>l.replace(/^250[-+][\w-]+=/,''));
  const list=(await read('circuit-status')).filter(l=>/^\d+ BUILT \$/.test(l)&&/PURPOSE=(GENERAL|CONFLUX_LINKED)/.test(l)&&!l.includes('IS_INTERNAL'));
  const used=(await read('stream-status')).filter(l=>/^\d+ SUCCEEDED \d+ /.test(l));
  const stream=used.find(l=>l.includes('check.torproject.org'))||used.pop();
  const line=list.find(l=>stream&&l.split(' ')[0]===stream.split(' ')[2])||list.pop();
  const hops=line&&line.split(' ')[2].split(',');
  if(!hops||hops.length!==3)return[];
  return Promise.all(hops.map(async h=>{
    const [id,name]=h.slice(1).split(/[~=]/);
    const ip=((await control([`GETINFO ns/id/${id}`])).match(/^r .*?(\d+\.\d+\.\d+\.\d+)/m)||[])[1]||'';
    const cc=ip?((await control([`GETINFO ip-to-country/${ip}`])).match(/=(\w\w)/)||[])[1]:'';
    return{name,ip,cc:(cc||'').toUpperCase()};
  }));
}
async function status(){
  if(!proxy)return{ok:false,info:'Не подключено',hops:[]};
  try{
    let info,hops=[];
    if(proxy===SOCKS){
      const r=await json('probe','https://check.torproject.org/api/ip');
      armed=r.IsTor===true;info=(armed?'Tor подключён. Выходной IP ':'Это не Tor: ')+r.IP;hops=await circuit();
    }else{
      const [a,b]=await Promise.all([json('probe','https://api.ipify.org?format=json'),json('direct','https://api.ipify.org?format=json')]);
      armed=a.ip!==b.ip;info=armed?'Прокси подключён. IP '+a.ip:'Утечка: виден ваш IP';
    }
    return{ok:armed,info,hops};
  }catch(e){armed=false;return{ok:false,info:'Нет соединения: '+e.message,hops:[]}}
}
async function setProxy(p){
  armed=false;proxy=p;
  for(const n of ['probe',...anon]){await route(S(n));await S(n).closeAllConnections()}
}
const stopTor=()=>{if(tor)tor.kill();tor=null};
const getTor=()=>new Promise((ok,no)=>execFile(win32?'powershell.exe':'sh',win32?['-NoProfile','-ExecutionPolicy','Bypass','-File',path.join(__dirname,'tor.ps1'),'get']:[path.join(__dirname,'tor.sh'),'get'],{timeout:600000},e=>e?no(Error('Не удалось скачать Tor')):ok()));
async function connect(nodes){
  await setProxy(null);stopTor();
  if(!fs.existsSync(bin))await getTor();
  fs.mkdirSync(path.join(D,'data'),{recursive:true,mode:0o700});
  const args=['--SocksPort','9250','--ControlPort','9251','--CookieAuthentication','1','--ConfluxEnabled','0',
    '--DataDirectory',path.join(D,'data'),'--GeoIPFile',path.join(D,'tor','data','geoip'),'--GeoIPv6File',path.join(D,'tor','data','geoip6')];
  ['EntryNodes','MiddleNodes','ExitNodes'].forEach((k,i)=>{if(/^[a-z]{2}$/.test(nodes[i]))args.push('--'+k,`{${nodes[i]}}`)});
  if(nodes.some(Boolean))args.push('--StrictNodes','1');
  const p=tor=spawn(bin,args,{env:{...process.env,LD_LIBRARY_PATH:path.dirname(bin)}});
  await new Promise((ok,no)=>{
    const t=setTimeout(()=>no(Error('Tor не подключился за 2 минуты. Попробуйте другие страны')),120000);
    p.stdout.on('data',d=>{if(String(d).includes('Bootstrapped 100%')){clearTimeout(t);ok()}});
    p.on('error',no);p.on('exit',()=>{clearTimeout(t);no(Error('Tor завершился. Проверьте, не занят ли порт 9250'))});
  });
  await setProxy(SOCKS);return status();
}
async function ownProxy(p){
  if(!/^(socks5|http):\/\/[\w.-]+:\d+$/.test(p))throw Error('Формат: socks5://host:port');
  stopTor();await setProxy(p);return status();
}
async function disconnect(){
  BrowserWindow.getAllWindows().filter(w=>w!==win).forEach(w=>w.destroy());
  stopTor();await setProxy(null);return status();
}
async function identity(){
  if(proxy!==SOCKS||!tor)throw Error('Сначала подключите Tor');
  BrowserWindow.getAllWindows().filter(w=>w!==win).forEach(w=>w.destroy());
  await control(['SIGNAL NEWNYM']);await S('probe').closeAllConnections();
  await new Promise(r=>setTimeout(r,3000));return status();
}
const OS={windows:['Windows NT 10.0; Win64; x64','Win32'],linux:['X11; Linux x86_64','Linux x86_64'],mac:['Macintosh; Intel Mac OS X 10_15_7','MacIntel']};
async function makeWindow(o,show){
  if(!armed)throw Error('Заблокировано: сначала подключитесь');
  const name='anon'+Date.now(),s=S(name);anon.add(name);await route(s);
  s.webRequest.onBeforeRequest((d,cb)=>cb({cancel:!armed&&/^(https?|wss?):/.test(d.url)}));
  s.setPermissionRequestHandler((w,p,cb)=>cb(false));s.setPermissionCheckHandler(()=>false);
  const [width,height]=o.screen.split('x').map(Number),[sys,platform]=OS[o.os];
  const w=new BrowserWindow({show,width:Math.min(width,1280),height:Math.min(height,720),useContentSize:true,autoHideMenuBar:true,webPreferences:{partition:name,sandbox:true,javascript:!show||o.js}});
  const c=w.webContents,ua=`Mozilla/5.0 (${sys}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${process.versions.chrome.split('.')[0]}.0.0.0 Safari/537.36`;
  c.setWebRTCIPHandlingPolicy('disable_non_proxied_udp');c.setUserAgent(ua);
  c.setWindowOpenHandler(({url})=>{if(/^https?:/.test(url))c.loadURL(url);return{action:'deny'}});
  w.on('closed',()=>{anon.delete(name);s.clearStorageData()});
  await c.loadURL('about:blank');c.debugger.attach();
  const cmd=(m,p)=>c.debugger.sendCommand(m,p);
  await cmd('Emulation.setUserAgentOverride',{userAgent:ua,acceptLanguage:o.lang,platform});
  await cmd('Emulation.setTimezoneOverride',{timezoneId:o.tz});
  await cmd('Emulation.setLocaleOverride',{locale:o.lang});
  await cmd('Emulation.setHardwareConcurrencyOverride',{hardwareConcurrency:Number(o.cores)});
  await cmd('Emulation.setDeviceMetricsOverride',{width:0,height:0,deviceScaleFactor:1,mobile:false,screenWidth:width,screenHeight:height});
  return w;
}
async function browse(o){
  const w=await makeWindow(o,true);
  w.loadURL(/^https?:\/\//i.test(o.url)?o.url:'https://'+o.url).catch(()=>{});
}
async function test(o){
  const st=await status(),w=await makeWindow(o,false);
  try{
    const r=await w.webContents.executeJavaScript(`new Promise(done=>{
      const found=[],pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]});
      pc.onicecandidate=e=>e.candidate&&found.push(e.candidate.candidate);
      pc.createDataChannel('x');pc.createOffer().then(d=>pc.setLocalDescription(d));
      setTimeout(()=>done({ua:navigator.userAgent,lang:navigator.language,tz:Intl.DateTimeFormat().resolvedOptions().timeZone,cores:navigator.hardwareConcurrency,screen:screen.width+'x'+screen.height,
      leak:found.filter(c=>/ srflx |\\s\\d+\\.\\d+\\.\\d+\\.\\d+\\s/.test(c))}),4000)})`);
    return{...st,rows:[['Соединение',st.info,st.ok],['WebRTC',r.leak.length?r.leak.join('; '):'адреса не видны',!r.leak.length],
      ['User-Agent',r.ua,r.ua.includes(OS[o.os][0])],['Язык',r.lang,r.lang===o.lang],['Часовой пояс',r.tz,r.tz===o.tz],
      ['Ядра',r.cores,r.cores===Number(o.cores)],['Экран',r.screen,r.screen===o.screen]]};
  }finally{w.destroy()}
}
app.whenReady().then(async()=>{
  await S('direct').setProxy({mode:'direct'});
  const cmds={status,connect,ownProxy,identity,disconnect,browse,test};
  ipcMain.handle('api',async(e,c,a)=>{try{return{v:await cmds[c](a)}}catch(x){return{error:x.message}}});
  win=new BrowserWindow({width:1100,height:880,backgroundColor:'#000',autoHideMenuBar:true,webPreferences:{preload:path.join(__dirname,'preload.js')}});
  win.loadFile('index.html');
  win.on('closed',()=>app.quit());
  app.on('will-quit',stopTor);
});
