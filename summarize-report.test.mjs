import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtemp, writeFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {summarize} from './summarize-report.mjs';

test('counts every status, retains no row data, and does not mutate input', () => {
  const rows = ['fresh','stale','future','missing','invalid','invalid-row'].map((status,index) =>
    ({index,status,ageSeconds:index<2?index:index===2?-1:null,privateNote:'omit me'}));
  const before=structuredClone(rows), result=summarize(rows);
  assert.equal(result.total,6);assert.equal(result.nonFresh,5);
  assert.deepEqual(Object.values(result.counts),[1,1,1,1,1,1]);
  assert.equal(JSON.stringify(result).includes('privateNote'),false);assert.deepEqual(rows,before);
});
test('empty report has explicit zero counts', () => {
  const r=summarize([]);assert.equal(r.total,0);assert.equal(r.nonFresh,0);
  assert.deepEqual(Object.values(r.counts),[0,0,0,0,0,0]);
});
test('duplicate indices are rejected even when statuses differ', () => {
  assert.throws(()=>summarize([{index:0,status:'missing',ageSeconds:null},{index:0,status:'invalid',ageSeconds:null}]));
});
test('rejects malformed rows, unknown statuses and inconsistent ages', () => {
  for(const row of [null,[],false,{index:-1,status:'missing',ageSeconds:null},
    {index:0,status:'ok',ageSeconds:0},{index:0,status:'fresh',ageSeconds:-1},
    {index:0,status:'future',ageSeconds:0},{index:0,status:'stale',ageSeconds:Infinity},
    {index:0,status:'missing',ageSeconds:0},{index:0,status:'fresh',ageSeconds:'0'}]) {
    assert.throws(()=>summarize([row]));
  }
  assert.throws(()=>summarize({}));
});
test('CLI distinguishes fresh, findings, empty and invalid reports', async () => {
  const dir=await mkdtemp(join(tmpdir(),'audit-summary-'));
  const script=fileURLToPath(new URL('./summarize-report.mjs',import.meta.url));
  try {
    for(const [input,code] of [[[{index:0,status:'fresh',ageSeconds:0}],0],
      [[{index:0,status:'missing',ageSeconds:null}],1],[[],0],[{},2]]) {
      const file=join(dir,'report.json');await writeFile(file,JSON.stringify(input));
      const r=spawnSync(process.execPath,[script,file],{encoding:'utf8'});assert.equal(r.status,code);
      if(code===2){assert.equal(r.stdout,'');assert.match(r.stderr,/array/);}
      else {assert.equal(JSON.parse(r.stdout).total,input.length);assert.equal(r.stderr,'');}
    }
    assert.equal(spawnSync(process.execPath,[script,join(dir,'absent.json')]).status,2);
    assert.equal(spawnSync(process.execPath,[script]).status,2);
  } finally {await rm(dir,{recursive:true,force:true});}
});
