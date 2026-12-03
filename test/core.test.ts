import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { unlinkSync } from 'node:fs';
import { createStore, processLead, processMeeting, processSupport, simulateFailure } from '../src/core.js';

const lead = { submissionId:'lead-case-0001', name:'Maya Chen', company:'Northstar Robotics', email:'maya@example.test', service:'AI automation', budget:'50k-plus', message:'We are exploring an automation program for the fictional sales team and want a detailed initial assessment.' };

test('valid lead is scored and CRM and notice writes are idempotent', () => {
  const db=createStore(); const first=processLead(db,lead); const repeated=processLead(db,lead);
  assert.equal(first.status,'success'); assert.equal((first.output as {priority:string}).priority,'high'); assert.equal(repeated.deduplicated,true);
  assert.equal(db.prepare('select count(*) n from crm').get()?.n,1); assert.equal(db.prepare('select count(*) n from notices').get()?.n,1); db.close();
});
test('malformed webhook is rejected and logged', () => {
  const db=createStore(); const result=processLead(db,{...lead,email:'bad'});
  assert.equal(result.status,'failed'); assert.equal(db.prepare('select count(*) n from failed_jobs').get()?.n,1); db.close();
});
test('duplicate concurrent deliveries collapse to one event', async () => {
  const db=createStore(); const results=await Promise.all(Array.from({length:12},()=>Promise.resolve(processLead(db,lead))));
  assert.equal(new Set(results.map(r=>r.id)).size,1); assert.equal(db.prepare('select count(*) n from events').get()?.n,1); db.close();
});
test('meeting output validates and malformed mock output is rejected', () => {
  const db=createStore(); const input={title:'Planning workshop',participants:['Maya Chen'],notes:'Synthetic notes with planning details.',objectives:['Agree on next steps']};
  assert.equal(processMeeting(db,input).status,'success'); assert.equal(processMeeting(db,{...input,title:'Another meeting'},()=>({agenda:['missing summary'],actions:[]})).status,'failed'); db.close();
});
test('support answers from fictional KB and escalates unknown questions', () => {
  const db=createStore();
  assert.equal((processSupport(db,{ticketId:'ticket-0001',customer:'Jordan',message:'How do I reset my password?'}).output as {escalated:boolean}).escalated,false);
  assert.equal((processSupport(db,{ticketId:'ticket-0002',customer:'Jordan',message:'Does your product support lunar logistics?'}).output as {escalated:boolean}).escalated,true); db.close();
});
test('bounded retries exhaust transient failures; success remains controllable', () => {
  const db=createStore(); assert.equal(simulateFailure(db,'network',3).output.attempts,3); assert.equal(simulateFailure(db,'429',2).output.result,'dead-lettered'); assert.equal(simulateFailure(db,'success').output.attempts,1); db.close();
});
test('persistent SQLite store survives a reopen', () => {
  const file=`.data/test-${randomUUID()}.sqlite`;
  try { const first=createStore(file); processLead(first,lead); first.close(); const second=createStore(file); assert.equal(second.prepare('select count(*) as n from crm').get()?.n,1); second.close(); }
  finally { for(const suffix of ['', '-shm', '-wal']) { try { unlinkSync(file+suffix); } catch { /* already removed */ } } }
});
test('unsafe database locations are rejected', () => {
  assert.throws(()=>createStore('../private.db'),/inside .data/); assert.throws(()=>createStore('.data/../../private.db'),/inside .data/);
});
