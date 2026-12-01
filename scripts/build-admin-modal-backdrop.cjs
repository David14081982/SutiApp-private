'use strict';
// Compile only the audited modules, preserving all unrelated workspace chunks.
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict'),crypto=require('crypto');
const root=path.resolve(__dirname,'..'),area=path.join(root,'docs/qa/evidence/admin-modal-backdrop');
const names=['screens-admin-affiliates.jsx','screens-admin-document-generation.jsx','document-layout-designer.jsx','screens-admin-fincat.jsx','screens-admin-flujos.jsx','screens-admin-membresias.jsx','screens-admin-pantallas.jsx','screens-admin-planes.jsx','screens-voting.jsx','ui.jsx','screens-farma.jsx','sicof-payment-behavior.jsx','sicof-admin.jsx'];
const read=p=>fs.readFileSync(p,'utf8'),box={};vm.createContext(box);vm.runInContext(read(process.env.SUTIAPP_BABEL_PATH||'C:/tmp/babel-standalone-7.29.0.min.js'),box);
const before=read(path.join(root,'app/bundle.js')).replace(/\r\n/g,'\n'),pattern=/\/\* @@file ([^\r\n]+) \*\/\r?\n[\s\S]*?(?=\/\* @@file |$)/g,chunks=[...before.matchAll(pattern)];assert.equal(chunks.map(m=>m[0]).join(''),before);
for(const name of names)assert.equal(chunks.filter(m=>m[1]===name).length,1,name);
const output=chunks.map(m=>names.includes(m[1])?`/* @@file ${m[1]} */\n(function(){\n${box.Babel.transform(read(path.join(root,'app',m[1])),{presets:['react'],filename:m[1]}).code}\n})();\n`:m[0]).join('').replace(/\r\n/g,'\n');new vm.Script(output);
fs.writeFileSync(path.join(root,'app/bundle.js'),output);
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
const result={status:'PASS',changedChunks:names,unrelatedChunksPreserved:chunks.length-names.length,bundleSha256:hash(output),productionPublished:false,sources:Object.fromEntries(names.map(n=>[n,hash(read(path.join(root,'app',n)))]))};
fs.writeFileSync(path.join(area,'build.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
