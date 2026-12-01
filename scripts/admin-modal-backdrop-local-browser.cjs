'use strict';
// Only the spawned QA browser maps the real app hostname to the local build.
// No OS hosts/DNS, production certificate, or application setting is changed.
const {chromium}=require(process.env.SUTIAPP_PLAYWRIGHT_PATH||'C:/tmp/sutiapp-playwright-audit/node_modules/playwright-core');const launch=chromium.launch.bind(chromium);chromium.launch=options=>launch({...options,args:[...(options.args||[]),'--host-resolver-rules=MAP sutiapp.com 127.0.0.1','--ignore-certificate-errors','--no-proxy-server']});
