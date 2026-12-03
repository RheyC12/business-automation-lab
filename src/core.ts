import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { isAbsolute, resolve, sep } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';

export const LeadSchema = z.object({ submissionId: z.string().min(8).max(80), name: z.string().trim().min(2).max(80), company: z.string().trim().min(2).max(100), email: z.email(), service: z.string().trim().min(2).max(120), budget: z.enum(['under-5k','5k-20k','20k-50k','50k-plus']), message: z.string().trim().min(10).max(2000) }).strict();
export const MeetingSchema = z.object({ title: z.string().min(3).max(120), participants: z.array(z.string().min(2)).min(1).max(20), notes: z.string().min(10).max(4000), objectives: z.array(z.string().min(3)).min(1).max(10) }).strict();
export const SupportSchema = z.object({ ticketId: z.string().min(8), customer: z.string().min(2), message: z.string().min(5).max(2000) }).strict();
export const MeetingOutputSchema = z.object({ summary: z.string(), agenda: z.array(z.string()).min(1), actions: z.array(z.object({ task: z.string(), owner: z.string(), dueDate: z.string() })) }).strict();
export type Lead = z.infer<typeof LeadSchema>;
export type EventStep = { name: string; status: 'success'|'warning'|'failed'; detail: string };
export type MeetingProvider = (meeting: z.infer<typeof MeetingSchema>) => unknown;

export function scoreLead(lead: Lead) {
  const points = (lead.budget === '50k-plus' ? 40 : lead.budget === '20k-50k' ? 30 : lead.budget === '5k-20k' ? 20 : 10) + (lead.message.length >= 120 ? 20 : 10) + (lead.service.toLowerCase().includes('automation') ? 20 : 10);
  return { score: points, priority: points >= 70 ? 'high' : points >= 50 ? 'medium' : 'low', reason: `Budget ${lead.budget}; message ${lead.message.length >= 120 ? 'has useful detail' : 'is brief'}; service ${lead.service.toLowerCase().includes('automation') ? 'matches automation focus' : 'is a general request'}.` };
}

export function createStore(filename = ':memory:') {
  if (filename !== ':memory:') { const base=resolve('.data'); const target=resolve(filename); if(isAbsolute(filename) || !target.startsWith(base+sep)) throw new Error('Database path must be :memory: or inside .data/'); }
  if (filename !== ':memory:') mkdirSync('.data', { recursive: true });
  const db = new DatabaseSync(filename);
  db.exec('PRAGMA journal_mode = WAL');
  db.exec(`CREATE TABLE IF NOT EXISTS events (id TEXT PRIMARY KEY, kind TEXT NOT NULL, input TEXT NOT NULL, output TEXT, status TEXT NOT NULL, steps TEXT NOT NULL, attempts INTEGER DEFAULT 0, created TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS crm (event_id TEXT PRIMARY KEY, record TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS notices (event_id TEXT PRIMARY KEY, payload TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS tickets (ticket_id TEXT PRIMARY KEY, record TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS failed_jobs (event_id TEXT PRIMARY KEY, reason TEXT NOT NULL);`);
  return db;
}
export function event(db: DatabaseSync, kind: string, input: unknown, run: (id: string) => { output: unknown; steps: EventStep[]; status?: string }) {
  const id = typeof input === 'object' && input !== null && 'submissionId' in input && typeof input.submissionId === 'string' ? input.submissionId : typeof input === 'object' && input !== null && 'ticketId' in input && typeof input.ticketId === 'string' ? input.ticketId : randomUUID();
  const previous = db.prepare('SELECT * FROM events WHERE id=?').get(id) as {id:string;kind:string;input:string;output:string|null;status:string;steps:string;attempts:number;created:string}|undefined;
  if (previous) return { ...previous, output: previous.output ? JSON.parse(previous.output) as unknown : null, steps: JSON.parse(previous.steps) as EventStep[], deduplicated: true };
  try {
    const result = run(id); const record = { id, kind, input: JSON.stringify(input), output: JSON.stringify(result.output), status: result.status ?? 'success', steps: JSON.stringify(result.steps), attempts: 0, created: new Date().toISOString() };
    db.prepare('INSERT INTO events VALUES (@id,@kind,@input,@output,@status,@steps,@attempts,@created)').run(record);
    return { ...record, output: result.output, steps: result.steps, deduplicated: false };
  } catch (error) {
    const steps: EventStep[] = [{name:'validation / processing',status:'failed',detail:error instanceof Error?error.message:'Unknown failure'}];
    const record={id,kind,input:JSON.stringify(input),output:null,status:'failed',steps:JSON.stringify(steps),attempts:0,created:new Date().toISOString()};
    db.prepare('INSERT OR IGNORE INTO events VALUES (@id,@kind,@input,@output,@status,@steps,@attempts,@created)').run(record); db.prepare('INSERT OR REPLACE INTO failed_jobs VALUES (?,?)').run(id,steps[0]?.detail ?? 'Unknown failure');
    return { ...record, output:null, steps, deduplicated:false };
  }
}

export function processLead(db: DatabaseSync, raw: unknown) {
  return event(db,'lead',raw,(id)=>{ const lead=LeadSchema.parse(raw); const qualification=scoreLead(lead); const steps:EventStep[]=[{name:'validate and normalize',status:'success',detail:`Validated synthetic lead for ${lead.company}.`},{name:'deduplicate event',status:'success',detail:`Unique submission ${lead.submissionId}.`},{name:'qualify lead',status:'success',detail:`Score ${qualification.score}; ${qualification.priority} priority. ${qualification.reason}`},{name:'simulated CRM write',status:'success',detail:'Stored locally with an idempotent event key.'},{name:'simulated notification',status:'success',detail:'Notification recorded locally; no email sent.'}]; const record={...lead,...qualification}; db.prepare('INSERT OR IGNORE INTO crm VALUES (?,?)').run(id,JSON.stringify(record)); db.prepare('INSERT OR IGNORE INTO notices VALUES (?,?)').run(id,JSON.stringify({to:lead.email,template:'new-lead',simulated:true})); return {output:record,steps}; });
}

export const deterministicMeetingProvider: MeetingProvider = (m) => ({summary:`${m.title}: ${m.objectives.join('; ')}`,agenda:m.objectives.map((o)=>`Discuss ${o}`),actions:[{task:'Share meeting follow-up',owner:m.participants[0]!,dueDate:new Date(Date.now()+7*86400000).toISOString().slice(0,10)}]});
export function processMeeting(db: DatabaseSync, raw: unknown, provider: MeetingProvider = deterministicMeetingProvider) {
  return event(db,'meeting',raw,()=>{ const m=MeetingSchema.parse(raw); const output=MeetingOutputSchema.parse(provider(m)); return {output:{...output,deliveries:['Google Calendar (simulated)','Notion (simulated)','Gmail (simulated)']},steps:[{name:'validate input',status:'success',detail:'Meeting details validated.'},{name:'deterministic mock AI',status:'success',detail:'Fixture-derived structured output; no LLM was called.'},{name:'validate structured output',status:'success',detail:'Output conforms to the meeting schema.'},{name:'simulated delivery',status:'success',detail:'Calendar, Notion and Gmail deliveries recorded as mock actions.'}]}; });
}

const kb=[{terms:['password','reset','login'],answer:'Use the fictional account recovery page in the sample product to request a reset link.'},{terms:['invoice','billing','payment'],answer:'Sample invoices are available in the fictional billing area; contact the billing team if an invoice is missing.'},{terms:['integration','api','webhook'],answer:'The fictional API guide covers integration setup. Verify endpoint and payload examples against your local sandbox.'}];
export function processSupport(db: DatabaseSync, raw: unknown) {
  return event(db,'support',raw,(id)=>{ const t=SupportSchema.parse(raw); const match=kb.find((item)=>item.terms.some((term)=>t.message.toLowerCase().includes(term))); const intent=match?.terms[0]??'other'; const escalate=!match; const output={intent,priority:/urgent|outage|down/i.test(t.message)?'high':'normal',answer:match?.answer??'I could not find a supported answer in the fictional knowledge base. A human reviewer should follow up.',escalated:escalate,confidence:match?0.86:0.25,source:match?'fictional knowledge base':'none'}; db.prepare('INSERT OR IGNORE INTO tickets VALUES (?,?)').run(id,JSON.stringify(output)); return {output,steps:[{name:'classify intent and priority',status:'success',detail:`Intent ${intent}; priority ${output.priority}.`},{name:'fictional knowledge base lookup',status:match?'success':'warning',detail:match?'Found a supported answer.':'No supported content found.'},{name:'grounded response and escalation',status:escalate?'warning':'success',detail:escalate?'Escalated for human review; no unsupported answer generated.':'Response grounded in fictional content.'},{name:'simulated ticket creation',status:'success',detail:'Ticket stored in the local simulator.'}]}; });
}

export function simulateFailure(db: DatabaseSync, scenario: string, retryLimit=3) {
  const allowed=['success','network','429','500','invalid-payload']; if(!allowed.includes(scenario)) throw new Error('Unknown failure scenario');
  const attempts=scenario==='success'?1:scenario==='invalid-payload'?1:retryLimit;
  const success=scenario==='success'; const steps:EventStep[] = Array.from({length:attempts},(_,i)=>({name:`attempt ${i+1}`,status:success?'success':'failed',detail:success?'Mock service responded successfully.':`${scenario} response; retry policy applied.`}));
  const id=`failure-${randomUUID()}`; const output={scenario,attempts,recovered:success,policy:'bounded exponential backoff (simulated, zero wait)',result:success?'completed':'dead-lettered'};
  db.prepare('INSERT INTO events VALUES (@id,@kind,@input,@output,@status,@steps,@attempts,@created)').run({id,kind:'failure-recovery',input:JSON.stringify({scenario}),output:JSON.stringify(output),status:success?'success':'failed',steps:JSON.stringify(steps),attempts,created:new Date().toISOString()});
  if(!success) db.prepare('INSERT INTO failed_jobs VALUES (?,?)').run(id,`Scenario ${scenario} exhausted or rejected retry policy.`);
  return {id,status:success?'success':'failed',output,steps};
}

export function list(table: string, db: DatabaseSync) { const names=['events','crm','notices','tickets','failed_jobs']; if(!names.includes(table)) throw new Error('Unknown local table'); return db.prepare(`SELECT * FROM ${table} ORDER BY rowid DESC LIMIT 100`).all(); }
