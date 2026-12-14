// Run from the repository root with node --test .github/regression.test.mjs (Node 20+).
// Only synthetic records, in-memory storage and mocked HTTP responses are used.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

async function load(name) {
  // Omit UI dependencies so importing classlist doesn't boot the whole browser app.
  const source = readFileSync(new URL('../crafticulum/app/js/' + name + '.js', import.meta.url), 'utf8');
  const isolated = source.replace(/^import .* from .*;$/gm, '');
  return import('data:text/javascript;base64,' + Buffer.from(isolated).toString('base64'));
}
const { parseList, match } = await load('classlist');
const { store, flush, queued, S } = await load('core');
let storage, calls, send, session;
const reply = (data = {ok:true}, status = 200) => new Response(JSON.stringify(data), {status});
const save = (value, path = 'registers/test') => store('set', {path, data:{value}});
const online = onLine => Object.defineProperty(globalThis, 'navigator', {value:{onLine}, configurable:true});

beforeEach(() => {
  S.me = {email:'one@example.invalid', dept:'A'};
  storage = new Map();
  calls = [];
  globalThis.localStorage = {getItem:key => storage.get(key) ?? null, setItem:(k,v) => storage.set(k,v)};
  globalThis.document = {querySelector:()=>null};
  session = () => reply({me:S.me});
  send = async (url, options) => { calls.push(JSON.parse(options.body)); return reply(); };
  globalThis.fetch = (url, options) => url.endsWith('auth.php?a=me') ? session() : send(url, options);
  online(false);
});

for (const status of [401, 403, 429, 503]) {
  test('HTTP ' + status + ' does not discard an offline register', async () => {
    await save('present');
    online(true);
    const ok = send;
    send = async () => reply({error:'failed'}, status);
    assert.equal(await flush(), 0);
    assert.equal(queued(), 1);
    send = ok;
    assert.equal(await flush(), 1);
    assert.equal(calls[0].data.value, 'present');
    assert.equal(queued(), 0);
  });
}

test('a sign-in page or negative acknowledgement cannot count as a save', async () => {
  await save('late');
  online(true);
  for (const response of [new Response('<html>Login</html>'), reply({ok:false}), reply({})]) {
    send = async () => response;
    assert.equal(await flush(), 0);
    assert.equal(queued(), 1);
  }
});

test('offline notes and deletions accept the actual notes response', async () => {
  await store('note', {lesson:'L1', text:'example'});
  await store('notedel', {lesson:'L1', id:'test'});
  online(true);
  send = async () => reply({notes:[]});
  assert.equal(await flush(), 2);
  assert.equal(queued(), 0);
});

test('an online write cannot accept a login page as confirmation', async () => {
  online(true);
  send = async () => new Response('<html>Sign in</html>');
  await assert.rejects(save('new'));
});

test('an old unlabelled queue stays intact without being replayed', async () => {
  const old = JSON.stringify([{url:'../store.php?a=set',body:{path:'registers/legacy'}}]);
  storage.set('cc_queue_v1', old);
  online(true);
  await flush();
  assert.equal(calls.length, 0);
  assert.equal(storage.get('cc_queue_v1'), old);
});

test('an edit made during a slow sync survives the first acknowledgement', async () => {
  await save('old');
  online(true);
  const ok = send;
  let complete;
  let started;
  const ready = new Promise(resolve => { started = resolve; });
  send = () => new Promise(resolve => { complete = resolve; started(); });
  const first = flush();
  await ready;
  assert.equal(await flush(), 0);
  online(false);
  await save('new');
  send = ok;
  complete(reply());
  await first;
  online(true);
  await flush();
  assert.deepEqual(calls.map(c => c.data.value), ['new']);
});

test('an older queued value cannot overwrite a newer online edit', async () => {
  await save('old');
  online(true);
  await save('new');
  await flush();
  assert.equal(calls.at(-1).data.value, 'new');
  assert.equal(queued(), 0);
});

test('a delete followed by recreation keeps its order', async () => {
  await save('old');
  await store('del', {path:'registers/test'});
  await save('new');
  online(true);
  await flush();
  assert.equal(calls.at(-1).data?.value, 'new');
});

test('queued changes stay with the original teacher and department', async () => {
  await save('private');
  online(true);
  const teacher = S.me;
  for (const user of [null, {...teacher, email:'other@example.invalid'}, {...teacher, dept:'B'}]) {
    S.me = user;
    assert.equal(await flush(), 0);
  }
  assert.equal(calls.length, 0);
  S.me = teacher;
  assert.equal(await flush(), 1);
});

test('another account in a second tab cannot receive a queued register', async () => {
  await save('private');
  online(true);
  session = () => reply({me:{...S.me, email:'other@example.invalid'}});
  await flush();
  assert.equal(calls.length, 0);
  assert.equal(queued(), 1);
});

test('a blocked document does not stop unrelated registers syncing', async () => {
  await save('blocked');
  await save('other','registers/other');
  online(true);
  send = async (_, opts) => JSON.parse(opts.body).data.value === 'blocked' ? reply({},403) : reply();
  assert.equal(await flush(), 1);
  assert.equal(queued(), 1);
});

test('storage failure is reported instead of claiming the edit is queued', async () => {
  localStorage.setItem = () => { throw new Error('quota'); };
  await assert.rejects(save('late'));
});

test('normal offline edits coalesce by path and preserve unrelated changes', async () => {
  await save('old');
  await save('second', 'registers/other');
  await save('updated');
  assert.equal(queued(), 2);
  online(true);
  assert.equal(await flush(), 2);
  assert.deepEqual(calls.map(c => c.data.value).sort(), ['second','updated']);
});

const group = {learners:[{id:'1', name:'Sam Green', ref:'A1'}]};
test('the downloadable template keeps the first name, surname and reference', () => {
  assert.deepEqual(parseList('\uFEFFFirst Name,Last Name,Student Ref\r\nAmira,Khan,0012\r\n'),
    [{name:'Amira Khan', first:'Amira', last:'Khan', ref:'0012'}]);
});
test('different references distinguish namesakes in an existing class', () => {
  const [row] = match(group, [{name:'Sam Green',ref:'B2'}]);
  assert.equal(row.l, null);
  assert.ok(!row.dup);
});
test('same reference with different spelling is imported only once', () => {
  const rows = match({learners:[]}, [{name:'Ben Green',ref:'AB1'}, {name:'Benjamin Green',ref:'ab1'}]);
  assert.equal(rows[1].dup, true);
});
test('spreadsheet tabs keep empty columns, commas and ID leading zeros', () => {
  assert.deepEqual(parseList('Name\tStudent ID\tExtra\nGreen, Sam\t0012\t\n\t123\tMissing'), [
    {name:'Green, Sam',ref:'0012'}
  ]);
});
test('quoted fields and semicolon exports retain punctuation', () => {
  assert.deepEqual(parseList('\uFEFFName;Student Ref\r\nGreen, Sam;002\r\n"Jo ""JJ"" Lee";003'), [
    {name:'Green, Sam',ref:'002'}, {name:'Jo "JJ" Lee',ref:'003'}
  ]);
});
test('names in different alphabets remain distinct', () => {
  const rows = match({learners:[]}, parseList('林明\n王美'));
  assert.ok(!rows[1].dup);
});
test('a unique name can still fill a missing reference', () => {
  const [row] = match({learners:[{id:'1',name:'Amira Khan'}]}, parseList('Khan Amira,00123'));
  assert.equal(row.fill,true);
  assert.equal(row.l.id,'1');
});
test('multiple existing namesakes cannot be assigned a reference by guesswork', () => {
  const [row] = match({learners:[{id:'1',name:'Sam Green'}, {id:'2',name:'Sam Green'}]},
    [{name:'Sam Green',ref:'A1'}]);
  assert.ok(row.conflict);
  assert.ok(!row.fill);
});
