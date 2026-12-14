import test, {beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {createContext, SourceTextModule} from 'node:vm';

const root = new URL('../crafticulum/app/js/',import.meta.url);
const file = name => readFileSync(new URL(name,root),'utf8');
const modules = new Map();
const listeners = {};
const teacher = {email:'teacher@example.invalid',role:'teacher',dept:'A',rooms:{}};
const group = {id:'g1',name:'Esports',learners:[{id:'1',name:'Zoë Reed',ref:'0043'}]};
let data, replies;
const json = item => ({json:JSON.stringify(item)});
const mocks = {
  console, Date, Promise, URL, URLSearchParams, Response, TextEncoder, TextDecoder,
  setTimeout, clearTimeout, setInterval:()=>0, clearInterval:()=>{}, navigator:{onLine:true},
  location:{hash:'#today',origin:'https://example.invalid'}, addEventListener:()=>{},
  localStorage:{getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)},
  document:{querySelector:()=>null,querySelectorAll:()=>[],addEventListener:()=>{},
    createElement:()=>({setAttribute(){},remove(){},contentWindow:{}}), body:{appendChild(){}}},
  fetch: async (url, opts) => {
    const name=url.split('=')[1];
    const result=await replies(name, opts?.body && JSON.parse(opts.body));
    return new Response(JSON.stringify(result));
  }
};
const context=createContext(mocks);
function getModule(name){
  name=name.split('?')[0].replace(/^\.\//,'');
  if(!modules.has(name)){
    let source=file(name);
    // Link the real ES module graph but do not start the shell or its polling loop.
    if(name==='main.js') source=source.slice(0,source.indexOf('window.addEventListener("hashchange"'));
    modules.set(name,new SourceTextModule(source,{context,identifier:name}));
  }
  return modules.get(name);
}
const main=getModule('main.js');
await main.link(getModule);
const boot=[...modules.keys()];
for(const name of readdirSync(root).filter(n=>n.endsWith('.js'))){
  const module=getModule(name);
  if(module.status==='unlinked') await module.link(getModule);
}
mocks.window={addEventListener:(name,cb)=>{listeners[name]=cb}};
const core=getModule('core.js');
await core.evaluate();
await main.evaluate();
const {parseRoute,findItems}=main.namespace;
const {S,loadAll,store,saveBook,book}=core.namespace;
beforeEach(()=>{
  data=new Map();
  Object.assign(S,{me:teacher,docs:{},sets:{},books:{},dept:[],tt:null,shared:[],regstatus:[],loaded:false});
  mocks.navigator.onLine=true;
  replies=name=>({all:{docs:{}},ttget:{data:null},deptget:{docs:[]}})[name]||{ok:true};
});
test('all app modules link, including the deferred screens',()=>{
  for(const [name,m] of modules) assert.ok(['linked','evaluated'].includes(m.status),name);
  for(const [,name] of file('main.js').matchAll(/import\("\.\/([\w-]+\.js)/g)){
    assert.ok(modules.has(name),name);
    assert.match(file(name),/export\s+(?:async\s+)?(?:function|const)\s+render\b/,name);
  }
});
test('Today startup stays below 25 modules and 125 KB gzip',()=>{
  const gzip=boot.reduce((n,f)=>n+gzipSync(file(f)).length,0);
  console.log('Static imports including entry point',boot.length,'gzip bytes',gzip);
  assert.ok(boot.length<=25 && gzip<125000);
  assert.ok(boot.includes('registers.js'));
  assert.ok(!boot.includes('marking.js') && !boot.includes('admin.js'));
});
test('deep links keep reserved characters in the right field',()=>{
  const r=parseRoute('#learners/a%2Fb%3Fc?q=A%26B%2B%25&l=7');
  assert.equal(r.id,'a/b?c'); assert.equal(r.q.get('q'),'A&B+%'); assert.equal(r.q.get('l'),'7');
});
test('unrecognised routes and unfinished escapes are recoverable',()=>{
  assert.equal(parseRoute('#unknown').screen,'today');
  assert.equal(parseRoute('#lesson/a%').id,'a%');
});
test('quick find accepts accents, references and lesson units',()=>{
  for(const q of ['zoe','0043']) assert.equal(findItems(q,[],[group],[])[0].href,'#learners/g1?l=1');
  assert.equal(findItems('unit 9',[],[],[{id:'A/B',title:'Design',unit:'Unit 9'}])[0].href,'#lesson/A%2FB');
  assert.equal(findItems('',[['today','Today']],[group],[]).length,1);
});
test('unavailable responses keep records and timetable visible',async()=>{
  S.tt={at:7}; S.sets.g1=group; S.docs.old={}; S.dept=[{path:'shared'}];
  replies=()=>{throw Error('offline')};
  assert.equal(await loadAll(),false);
  assert.equal(S.sets.g1,group); assert.equal(S.tt.at,7); assert.equal(S.dept.length,1);
});
test('valid empty responses still clear removed data',async()=>{
  S.sets.g1=group; S.tt={at:7};
  assert.equal(await loadAll(),true);
  assert.equal(S.sets.g1,undefined); assert.equal(S.tt,null);
});
test('a late response cannot undo a newer refresh',async()=>{
  let release;
  const wait=new Promise(r=>release=r);
  replies=name=>name==='all'?wait:name==='ttget'?{data:null}:{docs:[]};
  const slow=loadAll(); const basic=replies;
  replies=name=>name==='all'?{docs:{latest:{}}}:basic(name);
  await loadAll(); release({docs:{old:{}}}); await slow;
  assert.ok(S.docs.latest); assert.ok(!S.docs.old);
});
test('pending class lists overlay older server data after reopening',async()=>{
  mocks.navigator.onLine=false;
  await store('set',{path:'data/users/teacher/learners/g1',data:json(group)});
  await loadAll();
  assert.equal(S.sets.g1.learners[0].ref,'0043');
});
test('rapid register changes resolve all callers and save the latest mark once',{timeout:2500},async()=>{
  const writes=[];
  replies=(a,b)=>{if(a==='set')writes.push(JSON.parse(b.data.json));return {ok:true}};
  const b=book('g1'); b.sessions.x={marks:{one:'a'}};
  const one=saveBook(b); b.sessions.x.marks.one='p';
  const two=saveBook(b);
  assert.deepEqual(await Promise.all([one,two]),[true,true]);
  assert.equal(writes.length,1); assert.equal(writes[0].sessions.x.marks.one,'p');
});
test('without a timetable, consecutive absences still appear on Today',()=>{
  S.sets.g1=group;
  book('g1').sessions=Object.fromEntries(['01','02','03'].map(d=>['2026-12-'+d,{marks:{'1':'a'}}]));
  const today=getModule('today.js').namespace;
  assert.ok(today.needs().some(x=>x.kind==='flag'));
  assert.match(today.render(),/No timetable yet/);
});
test('closing a lesson cancels export preparation immediately',{timeout:1000},async()=>{
  const engine=getModule('engine.js').namespace;
  const pending=engine.prepare('one');
  engine.stop();
  await assert.rejects(pending,/closed/);
  assert.equal(engine.forId(),'');
});
