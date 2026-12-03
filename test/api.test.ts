import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import type { Express } from 'express';
import request from 'supertest';

let app:Express;
before(async()=>{process.env.NODE_ENV='test';({app}=await import('../src/server.js'));});
const newLead=(submissionId:string,patch:Record<string,unknown>={})=>({submissionId,name:'Taylor Nguyen',company:'Fictional Systems',email:'taylor@example.test',service:'Workflow automation',budget:'20k-50k',message:'A synthetic request to review business process automation.' ,...patch});

test('HTTP lead delivery normalizes identical retry and rejects conflicting payload',async()=>{
  const id='http-lead-case-0001',body=newLead(id,{name:'  Taylor Nguyen  ',email:'TAYLOR@EXAMPLE.TEST'});
  const a=await request(app).post('/api/leads').send(body);assert.equal(a.status,200);assert.equal(a.body.status,'success');
  const b=await request(app).post('/api/leads').send(newLead(id));assert.equal(b.status,200);assert.equal(b.body.deduplicated,true);
  const conflict=await request(app).post('/api/leads').send(newLead(id,{company:'Different Synthetic Co'}));assert.equal(conflict.status,409);assert.equal(conflict.body.status,'conflict');
});
test('workflow-scoped keys do not collide between lead and support',async()=>{
  const id='shared-event-id-0001';const lead=await request(app).post('/api/leads').send(newLead(id));const support=await request(app).post('/api/support').send({ticketId:id,customer:'Alex Doe',message:'How can I reset my password?'});
  assert.equal(lead.status,200);assert.equal(support.status,200);assert.equal(support.body.kind,'support');assert.equal(support.body.output.knowledgeBase.id,'KB-ACCOUNT-01');
});
test('duplicate concurrent HTTP deliveries keep one CRM and notification record',async()=>{
  const body=newLead('http-concurrent-id-0001'),[a,b]=await Promise.all([request(app).post('/api/leads').send(body),request(app).post('/api/leads').send(body)]);
  assert.equal(a.status,200);assert.equal(b.status,200);assert.equal([a.body,b.body].filter(x=>x.deduplicated).length,1);
  const crm=await request(app).get('/api/crm'),notices=await request(app).get('/api/notices');assert.equal(crm.body.filter((r:{event_id:string})=>r.event_id==='lead:http-concurrent-id-0001').length,1);assert.equal(notices.body.filter((r:{event_id:string})=>r.event_id==='lead:http-concurrent-id-0001').length,1);
});
test('Host and mutation Origin must remain on loopback',async()=>{
  const badHost=await request(app).post('/api/leads').set('Host','attacker.example').send(newLead('host-check-id-0001'));assert.equal(badHost.status,400);
  const badOrigin=await request(app).post('/api/leads').set('Origin','https://attacker.example').send(newLead('origin-check-id-0001'));assert.equal(badOrigin.status,403);
});
test('API rejects oversized or non-synthetic input and redacts secret-like values',async()=>{
  const oversized=await request(app).post('/api/leads').send({message:'x'.repeat(21000)});assert.equal(oversized.status,413);
  const nonSynthetic=await request(app).post('/api/leads').send(newLead('nonsynthetic-email-01',{email:'lead@real-company.com'}));assert.equal(nonSynthetic.status,400);
  const secret='api_key=sk-syntheticSecretValue';const response=await request(app).post('/api/leads').send(newLead('redaction-test-id-01',{message:`Please process this fictional request with ${secret} included for redaction testing.`}));assert.equal(response.status,200);assert.doesNotMatch(JSON.stringify(response.body),/sk-syntheticSecretValue/);assert.match(JSON.stringify(response.body),/REDACTED/);
});
test('retry engine actually invokes mock and replay reruns stored workflow safely',async()=>{
  const {createStore,processLead,replayFailedJob}=await import('../src/core.js');const db=createStore();const input=newLead('replay-lead-id-0001');
  const failed=await processLead(db,input,{scenario:'replay-once',deps:{sleep:async()=>{},now:()=> '2026-12-03T00:00:00.000Z'}});assert.equal(failed.status,'failed');assert.equal(failed.attempts,3);
  const first=await replayFailedJob(db,failed.id,{sleep:async()=>{},now:()=> '2026-12-03T00:00:01.000Z'});assert.equal(first.status,'recovered');
  const again=await replayFailedJob(db,failed.id,{sleep:async()=>{},now:()=> '2026-12-03T00:00:02.000Z'});assert.equal(again.status,'already_recovered');
  assert.equal(db.prepare('select count(*) n from crm where event_id=?').get(failed.id)?.n,1);assert.equal(db.prepare('select count(*) n from notices where event_id=?').get(failed.id)?.n,1);assert.equal(db.prepare('select count(*) n from replay_audit where event_id=?').get(failed.id)?.n,1);db.close();
});
test('unsuccessful and permanent replays retain failed-job state and audit',async()=>{
  const {processFailure,replayFailedJob,createStore}=await import('../src/core.js');const db=createStore();
  const transient=await processFailure(db,{failureId:'retry-fails-id-0001',scenario:'network'},{sleep:async()=>{}});const retry=await replayFailedJob(db,transient.id,{sleep:async()=>{}});assert.equal(retry.status,'replay_failed');assert.equal(db.prepare('select count(*) n from failed_jobs where event_id=?').get(transient.id)?.n,1);assert.equal(db.prepare('select count(*) n from replay_audit where event_id=? and status=\'failed\'').get(transient.id)?.n,1);
  const permanent=await processFailure(db,{failureId:'invalid-payload-id-0001',scenario:'invalid-payload'},{sleep:async()=>{}});const denied=await replayFailedJob(db,permanent.id);assert.equal(denied.status,'permanent_failure');assert.equal(db.prepare('select count(*) n from failed_jobs where event_id=?').get(permanent.id)?.n,1);db.close();
});
