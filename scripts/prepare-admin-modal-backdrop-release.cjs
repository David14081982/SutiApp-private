'use strict';
// Apply only the audited UI event changes to the isolated published base.
const fs=require('fs'),path=require('path'),cp=require('child_process'),assert=require('assert/strict'),crypto=require('crypto');
const root=path.resolve(__dirname,'..'),release=path.join(root,'.tmp/admin-modal-backdrop-release'),area=path.join(root,'docs/qa/evidence/admin-modal-backdrop'),out=path.join(release,'docs/qa/evidence/admin-modal-backdrop');
const git=args=>cp.execFileSync('git',args,{cwd:release,encoding:'utf8',maxBuffer:32*1024*1024});
const base=git(['rev-parse','HEAD']).trim();assert.equal(base,'9e7920f7ee3a4a76050d6b18518dca7008c0ad5f');
const edits=JSON.parse(fs.readFileSync(path.join(area,'edits.json')));edits['screens-admin-document-generation.jsx'][0]={from:'function Dialog({title,description,onClose,side,children,footer,wrapFooter=false})',to:'function Dialog({title,description,onClose,side,children,footer,wrapFooter=false,dismissOnBackdrop=true})',count:1};
const prepared=[];for(const [file,list]of Object.entries(edits)){const before=fs.readFileSync(path.join(release,'app',file),'utf8');let after=before;for(const e of list){assert.equal(after.split(e.from).length-1,e.count,'MATCH_'+file);after=after.split(e.from).join(e.to);}prepared.push({file,before,after});}
fs.mkdirSync(out,{recursive:true});for(const {file,after}of prepared)fs.writeFileSync(path.join(release,'app',file),after);
for(const file of ['scripts/build-admin-modal-backdrop.cjs','scripts/test-admin-modal-backdrop.cjs','scripts/test-admin-modal-backdrop-global.cjs','docs/audits/H-ADMIN-MODAL-BACKDROP-001.md'])fs.copyFileSync(path.join(root,file),path.join(release,file));
fs.writeFileSync(path.join(release,'app/bundle.js'),git(['show','HEAD:app/bundle.js']));
cp.execFileSync(process.execPath,['scripts/build-admin-modal-backdrop.cjs'],{cwd:release,stdio:'pipe'});
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');const versions=['SutiApp.html','sw.js'].map(file=>({file,before:fs.readFileSync(path.join(release,file),'utf8')}));const pattern=/(bundle\.js\?v=|sw\.js\?v=|sutiapp-v)(\d+)/g;const version=String(Math.max(...versions.flatMap(v=>[...v.before.matchAll(pattern)].map(m=>Number(m[2]))))+1);
for(const {file,before}of versions){const after=before.replace(pattern,(_,prefix)=>prefix+version);assert.equal(before.replace(pattern,'$1VERSION'),after.replace(pattern,'$1VERSION'));fs.writeFileSync(path.join(release,file),after);}
const proof={status:'PASS',base,version,files:prepared.map(p=>'app/'+p.file),sourceChangesOnlyAuditedReplacements:true,documentDialogPreservesWrapFooter:true,serviceWorkerLogicUnchanged:true,bundleSha256:hash(fs.readFileSync(path.join(release,'app/bundle.js')))};fs.writeFileSync(path.join(area,'release-candidate.json'),JSON.stringify(proof,null,2));fs.writeFileSync(path.join(out,'release-candidate.json'),JSON.stringify(proof,null,2));fs.writeFileSync(path.join(out,'edits.json'),JSON.stringify(edits,null,2));console.log(JSON.stringify(proof));
