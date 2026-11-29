import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];
const check = (v, msg) => { if (!v) errors.push(msg); };
const read = p => JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const hash = p => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
try {
  const must = ['AGENTS.md','GOAL.md','PLANS.md','README.md','PROMPTS.md','docs/PRODUCT.md','docs/REPOSITORY.md','docs/ARCHITECTURE.md','docs/CONTRACTS.md','docs/MOTION.md','docs/LOCALIZATION.md','docs/UI_UX.md','docs/AGENT_RUNTIME.md','docs/MCP.md','docs/EXPORT.md','docs/QUALITY.md','docs/EVALUATION.md','docs/SECURITY.md','docs/TEMPLATES.md','docs/RESEARCH.md','docs/DECISIONS.md','harness/state.json','scripts/check-evidence.mjs'];
  for (const p of must) check(fs.existsSync(path.join(root,p)),`Missing ${p}`);
  const req = read('spec/requirements.json');
  check(req.requirements.length===req.mandatoryLocalCount,'Requirement count mismatch');
  check(new Set(req.requirements.map(r=>r.id)).size===req.requirements.length,'Duplicate requirement ID');
  for (const r of req.requirements) check(/^G[0-9]$/.test(r.gate)&&r.mandatory===true&&r.command&&r.acceptance&&r.evidencePath,`Invalid requirement ${r.id}`);
  const templates=read('spec/templates.json');
  check(templates.referenceEntries.length===73&&new Set(templates.referenceEntries.map(t=>t.referenceId)).size===73,'Reference registry mismatch');
  const motion=read('spec/motion-presets.json');
  check(motion.presets.length>=40&&new Set(motion.presets.map(x=>x.id)).size===motion.presets.length,'Motion registry mismatch');
  const tools=read('spec/mcp-tools.json');
  check(new Set(tools.tools.map(t=>t.name)).size===tools.tools.length,'Duplicate MCP tool');
  for(const dir of ['.agents/skills','skills/slideforge']) for(const e of fs.readdirSync(path.join(root,dir),{withFileTypes:true})) if(e.isDirectory()) { const p=path.join(root,dir,e.name,'SKILL.md'); check(fs.existsSync(p)&&fs.readFileSync(p,'utf8').startsWith(`---\nname: ${e.name}\ndescription:`),`Invalid skill ${e.name}`); }
  const ignore=fs.readFileSync(path.join(root,'.gitignore'),'utf8'); check(ignore.includes('fixtures/private/'),'Private fixture ignore missing');
  if(fs.existsSync(path.join(root,'fixtures/private/inventory.json'))) {const inv=read('fixtures/private/inventory.json'); for(const f of inv.fixtures) {const p=path.resolve(root,f.path);check(p.startsWith(path.join(root,'fixtures','private')+path.sep)&&fs.existsSync(p)&&hash(p)===f.sha256,`Private fixture missing/hash mismatch ${f.path}`);} check(inv.fixtures.length===3,'Expected three original archives');} else console.warn('Private inventory not present; private import must be reported unverified.');
  const state=read('harness/state.json');check(Object.keys(state.gates).length===10,'Gate ledger mismatch');
  if(errors.length) throw new Error(errors.join('\n'));
  console.log(JSON.stringify({status:'PASS',scope:'starter-kit preflight ONLY; product not verified',requirements:req.requirements.length,referenceEntries:templates.referenceEntries.length,motionPresets:motion.presets.length,mcpTools:tools.tools.length},null,2));
}catch(e){console.error('PREFLIGHT FAILED:',e.message);process.exitCode=1;}
