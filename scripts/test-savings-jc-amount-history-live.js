'use strict';
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const ExcelJS=require('../app/vendor/exceljs-4.4.0/exceljs.min.js');
async function run(){
 // Reuse the exact existing Admin > Ahorro > Reporte JC route, with new evidence only.
 const source=fs.readFileSync(path.join(__dirname,'test-savings-jc-report-live.js'),'utf8')
  .replace("out=path.join(root,'docs/qa/evidence/savings-jc-report')","out=path.join(root,'docs/qa/evidence/savings-jc-amount-history')")
  .replace(/main\(\);\s*$/,'return main();');
 await new Function('require','__dirname',source)(require,__dirname);
 if(process.exitCode) return;
 const wb=new ExcelJS.Workbook();await wb.xlsx.load(fs.readFileSync(process.argv[4]));
 assert.deepEqual(wb.worksheets.map(w=>w.name),['Ahorro','Retiro','Notas','Monto a Ahorrar']);
 const ws=wb.getWorksheet('Monto a Ahorrar');
 assert.deepEqual(ws.getRow(1).values.slice(1),['Folio','Fecha del cambio','Monto Actual','Nuevo Monto','¿Cambio realizado?']);
 const covered=new Set();ws.eachRow((r,n)=>{if(n>1)covered.add(r.getCell(1).value);});
 const people=wb.getWorksheet('Ahorro');for(let r=2;r<people.rowCount;r++)assert(covered.has(people.getCell(r,1).value));
 assert.equal(ws.getCell('A2').value,'0002');assert.equal(ws.getCell('A2').numFmt,'@');
 const report={status:'PASS',sheets:wb.worksheets.map(w=>w.name),historyRows:ws.rowCount-1,peopleCovered:people.rowCount-2,
  fiveColumns:true,textFolios:true,commentsPresent:!!ws.getCell('B2').note};
 fs.writeFileSync(path.join(__dirname,'../docs/qa/evidence/savings-jc-amount-history/download.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
}
run().catch(e=>{console.error(e.message);process.exitCode=1;});
