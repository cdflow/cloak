const fs=require('fs'),path=require('path'),os=require('os'),net=require('net'),crypto=require('crypto'),{execFileSync,spawn}=require('child_process');
const D=path.join(os.homedir(),'.cloak'),win32=process.platform==='win32';
const bin=path.join(D,'tor','tor',win32?'tor.exe':'tor'),pid=path.join(D,'tor.pid');
const BASE='https://dist.torproject.org/torbrowser';
const load=async u=>{const r=await fetch(u);if(!r.ok)throw Error('HTTP '+r.status+' '+u);return Buffer.from(await r.arrayBuffer())};
const args=()=>['--SocksPort','9250','--DataDirectory',path.join(D,'data'),'--GeoIPFile',path.join(D,'tor','data','geoip'),'--GeoIPv6File',path.join(D,'tor','data','geoip6')];
const env=()=>({...process.env,LD_LIBRARY_PATH:path.dirname(bin)});
const busy=()=>new Promise(done=>{const c=net.connect(9250,'127.0.0.1');c.on('connect',()=>{c.destroy();done(true)});c.on('error',()=>done(false))});
async function get(){
  if(process.arch!=='x64')throw Error('Поддерживается только x86_64');
  const list=String(await load(BASE+'/'));
  const v=[...list.matchAll(/href="(\d+(?:\.\d+)+)\/"/g)].map(m=>m[1]).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})).pop();
  const name=`tor-expert-bundle-${win32?'windows':'linux'}-x86_64-${v}.tar.gz`;
  const file=await load(`${BASE}/${v}/${name}`);
  const line=String(await load(`${BASE}/${v}/sha256sums-signed-build.txt`)).split('\n').find(l=>l.trim().endsWith(name));
  if(!line||line.split(/\s+/)[0]!==crypto.createHash('sha256').update(file).digest('hex'))throw Error('Контрольная сумма не совпала');
  await stop();
  const dir=path.join(D,'tor');fs.rmSync(dir,{recursive:true,force:true});fs.mkdirSync(dir,{recursive:true});
  fs.writeFileSync(path.join(D,name),file);
  execFileSync('tar',['-xzf',path.join(D,name),'-C',dir]);fs.rmSync(path.join(D,name));
  return'Tor '+v+' установлен';
}
async function start(){
  if(await busy())return'Порт 9250 уже занят: Tor, вероятно, запущен';
  if(!fs.existsSync(bin))await get();
  fs.mkdirSync(path.join(D,'data'),{recursive:true,mode:0o700});
  const log=fs.openSync(path.join(D,'tor.log'),'w');
  const p=spawn(bin,args(),{env:env(),detached:true,windowsHide:true,stdio:['ignore',log,log]});
  p.unref();fs.writeFileSync(pid,String(p.pid));
  return'Tor запускается, SOCKS5 127.0.0.1:9250';
}
async function stop(){
  if(fs.existsSync(pid)){
    if(await busy())try{process.kill(Number(fs.readFileSync(pid)))}catch{}
    fs.rmSync(pid);
  }
  return'Tor остановлен';
}
async function status(){
  try{return String(execFileSync(win32?'curl.exe':'curl',['-s','-m','30','--socks5-hostname','127.0.0.1:9250','https://check.torproject.org/api/ip']))}
  catch{return'Tor не запущен или нет связи'}
}
module.exports={D,bin,args,env,get,start,stop,status};
