import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createStore, historyDetail, list, processFailure, processLead, processMeeting, processSupport, replayFailedJob, validateRuntimeConfig } from './core.js';

const projectRoot=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const config=validateRuntimeConfig(process.env,projectRoot);
const db=createStore(process.env.DB_PATH??':memory:',projectRoot);
const port=Number(process.env.PORT??3000);
if(!Number.isInteger(port)||port<1||port>65535)throw new Error('PORT must be a valid TCP port.');
function localAuthority(value:string|undefined){if(!value)return false;try{const u=new URL(`http://${value}`);return (u.hostname==='127.0.0.1'||u.hostname==='[::1]')&&!u.username&&!u.password;}catch{return false;}}
export const app=express();
app.disable('x-powered-by');
app.use((req,res,next)=>{if(!localAuthority(req.headers.host))return res.status(400).json({error:'Host must be loopback.'});if(['POST','PUT','PATCH','DELETE'].includes(req.method)&&req.headers.origin){try{const o=new URL(req.headers.origin);if(o.protocol!=='http:'||!localAuthority(o.host)||o.host!==req.headers.host)return res.status(403).json({error:'Mutation origin must match the loopback host.'});}catch{return res.status(403).json({error:'Invalid mutation origin.'});} }next();});
app.use(express.json({limit:'20kb',strict:true}));
const staticRoot=path.resolve(projectRoot,'public');app.use(express.static(staticRoot,{fallthrough:true,index:'index.html'}));
function statusCode(result:{status:string;permanent?:boolean}){if(result.status==='conflict')return 409;if(result.status==='permanent_failure')return 400;if(result.status==='failed')return 502;return 200;}
app.get('/api/health',(_req,res)=>res.json({status:'ok',mode:'local synthetic simulator',storage:process.env.DB_PATH?'.data/':'memory'}));
app.post('/api/leads',async(req,res)=>{const result=await processLead(db,req.body);res.status(statusCode(result)).json(result);});
app.post('/api/meetings',async(req,res)=>{const malformed=req.query.malformed==='true';const result=await processMeeting(db,req.body,malformed?()=>({agenda:['missing summary'],actions:[{task:'Follow up',owner:'unknown',dueDate:'someday'}]}):undefined);res.status(statusCode(result)).json(result);});
app.post('/api/support',async(req,res)=>{const result=await processSupport(db,req.body);res.status(statusCode(result)).json(result);});
app.post('/api/failures',async(req,res)=>{const result=await processFailure(db,req.body);res.status(statusCode(result)).json(result);});
app.post('/api/replay/:id',async(req,res)=>{const result=await replayFailedJob(db,req.params.id);const code=result.status==='not_found'?404:result.status==='permanent_failure'?409:result.status==='replay_failed'?502:200;res.status(code).json(result);});
app.get('/api/events/:id',(_req,res)=>{const detail=historyDetail(decodeURIComponent(_req.params.id),db);if(!detail)return res.status(404).json({error:'Execution not found.'});res.json(detail);});
for(const table of ['events','crm','notices','tickets','failed_jobs','replay_audit'])app.get(`/api/${table}`,(_req,res)=>res.json(list(table,db)));
app.use((err:unknown,_req:express.Request,res:express.Response,next:express.NextFunction)=>{void next;const error=err as {type?:string};const code=error.type==='entity.too.large'?413:400;res.status(code).json({error:err instanceof Error?err.message:'Malformed request'});});
if(process.env.NODE_ENV!=='test')app.listen(port,config.host,()=>console.log(`Business Automation Lab listening on http://${config.host}:${port}`));
