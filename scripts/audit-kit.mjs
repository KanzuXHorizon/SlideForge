// Executable starter-contract checks only; not an application test or WCAG certification.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const errors=[];const check=(condition,message)=>{if(!condition)errors.push(message)};
const tokens=read('spec/tokens.json'), rules=read('spec/layout-rules.json'), parity=read('spec/action-parity.json'), mcp=read('spec/mcp-tools.json'), req=read('spec/requirements.json');
const luma=hex=>{if(!/^#[\da-f]{6}$/i.test(hex))throw Error('Invalid color '+hex);const c=hex.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2]};
const ratios=rules.contrastPairs.map(p=>{const pal=p.palette.split('.').reduce((o,k)=>o[k],tokens);const a=luma(pal[p.foreground]),b=luma(pal[p.background]),ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);check(ratio>=p.minimum,`Contrast ${p.palette} ${p.foreground}/${p.background}: ${ratio}`);return {...p,ratio:Number(ratio.toFixed(2))}});
const [w,h]=rules.canvas; const margin=rules.safeMargin;
for(const bp of rules.blueprints){
 check(new Set(bp.slots.map(s=>s.id)).size===bp.slots.length,`Duplicate slot ${bp.id}`);
 for(const a of bp.slots){const m=bp.allowFullBleed?.includes(a.id)?0:margin;check([a.x,a.y,a.width,a.height].every(Number.isFinite)&&a.width>0&&a.height>0&&a.x>=m&&a.y>=m&&a.x+a.width<=w-m&&a.y+a.height<=h-m,`Invalid slot ${bp.id}/${a.id}`)}
 for(let i=0;i<bp.slots.length;i++)for(let j=i+1;j<bp.slots.length;j++){const a=bp.slots[i],b=bp.slots[j];const dx=Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x),dy=Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y);check(!(dx>0&&dy>0),`Overlap ${bp.id}/${a.id}/${b.id}`)}
}
const tools=new Map(mcp.tools.map(t=>[t.name,t]));
check(new Set(parity.operations.map(o=>o.operation)).size===parity.operations.length,'Duplicate action');
for(const op of parity.operations)check(tools.has(op.mcpTool)&&tools.get(op.mcpTool).readOnly===false&&op.verification&&op.scope,`Unmapped or read-only mutation ${op.operation}`);
for(const name of parity.queryTools)check(tools.get(name)?.readOnly===true,`Missing read-only query ${name}`);
for(const id of ['DES-01','UX-05','UX-06','UX-07','DATA-01','PRES-01','ACT-01','ACT-02','IMP-03','AUD-03'])check(req.requirements.some(x=>x.id===id&&x.mandatory),`Missing V3 requirement ${id}`);
for(const p of ['docs/SLIDE_DESIGN_SYSTEM.md','docs/USER_JOURNEYS.md','docs/MCP_ACTION_PARITY.md','docs/FINAL_AUDIT_V3.md','fixtures/public/v3-journeys.json','docs/adr/ADR-020-shared-command-parity.md','docs/adr/ADR-021-layout-and-presenter-journeys.md'])check(fs.existsSync(path.join(root,p)),`Missing ${p}`);
if(errors.length){console.error(errors.join('\n'));process.exitCode=1}else console.log(JSON.stringify({status:'PASS',scope:'starter contracts only, not product verification',blueprints:rules.blueprints.length,contrastPairs:ratios.length,minContrast:Math.min(...ratios.map(r=>r.ratio)),operations:parity.operations.length,queries:parity.queryTools.length,requirements:req.requirements.length,ratios},null,2));
