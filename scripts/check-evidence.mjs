// Structural evidence validation only. Run actual test suite first; this does not certify truth of reports.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import {execFileSync} from 'node:child_process'; import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const errors=[];const check=(v,m)=>{if(!v)errors.push(m)};
try{
 const report=JSON.parse(fs.readFileSync(path.resolve(root,process.argv[2]||'harness/EVAL_REPORT.json'),'utf8'));
 const req=JSON.parse(fs.readFileSync(path.join(root,'spec/requirements.json'),'utf8')).requirements;
 const head=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
 check(report.schemaVersion===1,'schemaVersion must equal 1');check(report.commit===head,'Evidence commit not HEAD');
 check(execFileSync('git',['status','--porcelain','--untracked-files=no'],{cwd:root,encoding:'utf8'}).trim()==='', 'Tracked checkout not clean');
 check(Array.isArray(report.conditionalChecks),'Missing conditional check inventory');
 const items=Array.isArray(report.requirements)?report.requirements:[];check(new Set(items.map(x=>x.id)).size===items.length,'Duplicate evidence IDs');
 check(items.every(e=>req.some(r=>r.id===e.id)), 'Unknown evidence ID');
 for(const r of req.filter(x=>x.mandatory)){
  const e=items.find(x=>x.id===r.id);if(!e){errors.push(`Missing ${r.id}`);continue;}
  check(e.status==='pass'&&e.exitCode===0&&e.commit===head,`Not fresh passing ${r.id}`);
  check(e.command===r.command,`Executed command must match requirement ${r.id}`);
  check(Array.isArray(e.artifacts)&&e.artifacts.some(a=>a.path===r.evidencePath),`Missing designated evidence artifact ${r.id}`);
  check(Array.isArray(e.assertions)&&e.assertions.length>0&&e.assertions.every(x=>typeof x==='string'&&x.trim().length>0),`No named assertions ${r.id}`);
  check(Array.isArray(e.artifacts)&&e.artifacts.length>0,`No artifacts ${r.id}`);
  for(const a of e.artifacts||[]){
   const p=path.resolve(root,a.path||''); const base=path.resolve(root,'artifacts')+path.sep;
   if(!p.startsWith(base)||!fs.existsSync(p)||!fs.statSync(p).isFile()||fs.statSync(p).size===0||!fs.realpathSync(p).startsWith(base)){errors.push(`Invalid evidence path ${r.id}`);continue;}
   check(crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex')===a.sha256,`Hash mismatch ${r.id}: ${a.path}`);
  }
 }
 if(errors.length)throw new Error(errors.join('\n'));
 console.log('Evidence structure/hash checks PASS; actual test and independent review results still required.');
}catch(e){console.error('EVIDENCE CHECK FAILED:',e.message);process.exitCode=1;}
