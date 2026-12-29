/* Reproducible SutiApp bundle builder. Optional Babel path supports sources with JSX syntax. */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
const babelPath = process.argv[2];
const sandbox = {};
if (babelPath) {
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.resolve(babelPath), 'utf8'), sandbox, { filename: babelPath });
  if (!sandbox.Babel) throw new Error('Babel Standalone failed to initialize');
}

// H-SICOF-001 integration: private repositories and focal UI dependencies.
const files = [
  'document-transfer.js', 'document-integration.js', 'financial-document-review-repository.js', 'financial-document-review.jsx',
  'finance-blocks-repository.js', 'finance-blocks.jsx', 'loan-availability-admin.js', 'finance-suspension.js',
  'sutifinanzas-repository.js', 'sutifinanzas-print-reports.js', 'sutifinanzas-print-reports.jsx', 'sutifinanzas-admin.jsx',
  'sutifinanzas-requisiciones-repository.js', 'screens-sutifinanzas-requisiciones.jsx', 'sutifinanzas-req-pide.jsx', 'sutifinanzas-req-autoriza.jsx', 'sutifinanzas-req-finanzas.jsx',
  'sutifinanzas-requisiciones-admin.jsx',
  'reports-jc-repository.js', 'reports-jc-export.js', 'cash-flow-export.js', 'cash-flow-report.jsx', 'reports-jc-admin.jsx', 'savings-refunds-repository.js', 'savings-refunds-admin.jsx', 'savings-regularization-admin.jsx',
  'investors-model.js', 'investors-repository.js', 'investors-admin.jsx',
  'sicof-repository.js', 'sicof-payment-behavior.jsx', 'sicof-simulation-client.js', 'sicof-file-repository.js', 'sicof-file-flow.jsx', 'sicof-admin.jsx', 'savings-period-breakdown.jsx',
  'document-generation-design.js','document-generation-repository.js','document-layout-repository.js','document-layout-designer.jsx','screens-admin-document-generation.jsx', 'farma-repository.js', 'screens-farma.jsx',
  'login-history-repository.js', 'screens-admin-login-history.jsx',
  'voting-design.js', 'voting-repository.js', 'screens-voting.jsx',
  'vendor-qrcode-generator.js',
  'assets-registry.jsx', 'assets-store.jsx', 'assets-resolver.jsx', 'motion.jsx',
  'icons.jsx', 'brand.jsx', 'ui.jsx', 'request-submission-success.jsx', 'image-viewer.jsx', 'rich-text.jsx', 'press.jsx', 'reveal-cards.jsx',
  'union-screen-registry.js', 'data.jsx', 'visual-repositories.js', 'visual-content.js', 'content-repositories.js', 'content-state.js', 'admin-repository.js', 'admin-cutover-repository.js', 'data-export-repository.js', 'admin-affiliates-repository.js', 'program-request-repository.js', 'admin-finance-queue-repository.js', 'private-resource-demand.js', 'document-workflow-repository.js', 'bank-account-repository.js', 'program-terms-repository.js', 'credential-qr-repository.js', 'marketplace-repository.js', 'program-catalog-repository.js', 'popup-proposal-repository.js', 'payroll-declaration-repository.js', 'savings-repository.js', 'investment-copy-repository.js',
  'admin-request-deletion-repository.js', 'institutional-repositories.js', 'institutional-content.js', 'tweaks-panel.jsx', 'signature.jsx',
  'screens-home-r2.jsx', 'screens-financiera.jsx', 'savings-request-form.jsx', 'screens-savings.jsx', 'investment-copy-store.jsx', 'screens-inversion.jsx', 'screens-loan.jsx',
  'seniority-repository.js', 'screens-seniority.jsx', 'screens-marketplace.jsx', 'screens-terreno.jsx', 'convenios-repository.js', 'screens-convenios.jsx',
  'request-notifications.js', 'history-loans-repository.js',
  'history-statement.js', 'history-loans.jsx',
  'screens-historial.jsx', 'screens-credencial.jsx', 'image-slot.js',
  'screens-documentos.jsx', 'admin-store.jsx', 'admin-cutover-store.jsx', 'editorial-repository.js', 'editorial-content.jsx', 'custom-screen.jsx',
  'sindicato-store.jsx', 'finance-store.jsx', 'savings-store.jsx', 'quotes-store.jsx', 'operations-store.jsx', 'flow-store.jsx',
  'funds-store.jsx', 'savings-loan-eligibility.js', 'admin-popup-editor.jsx', 'savings-review-repository.js', 'savings-access-admin.jsx', 'savings-recorded-history.jsx', 'savings-withdrawal-list.jsx', 'savings-review-admin.jsx', 'savings-operations-admin.jsx', 'savings-retirement-admin.jsx', 'savings-yield-admin.jsx',
  'section-responsibility.jsx', 'screens-admin-roles.jsx', 'screens-admin-content.jsx', 'screens-admin-news.jsx',
  'screens-admin-convenios.jsx', 'screens-admin-sindicato.jsx', 'history-sync-admin.js', 'screens-admin-finanzas.jsx', 'screens-admin-fondos.jsx', 'screens-admin-fincat.jsx', 'screens-admin-flujos.jsx', 'screens-admin-inversion.jsx', 'screens-admin-documents.jsx',
  'fincat-store.jsx', 'program-general-info.jsx',
  'savings-panel-repository.js', 'savings-withdrawal-history-repository.js', 'savings-individual-withdrawal-repository.js', 'savings-individual-withdrawal.jsx',
  'savings-panel-reference.jsx',
  'savings-certification-admin.jsx', 'savings-bulk-admin.jsx', 'savings-runtime-admin.jsx', 'savings-rh-repository.js', 'savings-rh-report.jsx', 'savings-jc-repository.js', 'savings-jc-import.js', 'savings-jc-grid.jsx', 'savings-panel-admin.jsx',
  'screens-admin-branding.jsx', 'screens-admin-visual-crud.jsx', 'screens-admin-identity.jsx', 'screens-admin-pantallas.jsx', 'screens-admin-requests.jsx', 'screens-admin-data-exports.jsx', 'screens-admin-affiliates.jsx', 'screens-admin-savings.jsx', 'screens-admin-access.jsx', 'screens-admin.jsx',
  'company-store.jsx', 'catalog-store.jsx', 'screens-program-product-payment.jsx', 'renta-car.jsx', 'renta-car-catalog.jsx', 'screens-catalogo.jsx',
  'program-catalog-admin-store.jsx', 'screens-admin-program-products.jsx',
  'screens-admin-catalogo.jsx', 'screens-admin-planes.jsx', 'membership-repository.js', 'membership-store.jsx',
  'screens-membresias.jsx', 'screens-membership-application.jsx', 'screens-admin-membresias.jsx',
  'screens-company-modules.jsx', 'screens-company.jsx',
  'text-size-preferences.js', 'affiliate-view-model.js', 'affiliate-auth.js', 'request-push.js', 'app.jsx',
];

const chunks = files.map((file) => {
  const filePath = path.join(root, 'app', file);
  const source = fs.readFileSync(filePath, 'utf8').replace(/\r\n/g, '\n');
  const code = file.endsWith('.jsx') && sandbox.Babel
    ? sandbox.Babel.transform(source, { presets: ['react'], filename: file }).code
    : source.trimEnd();
  return `/* @@file ${file} */\n(function(){\n${code}\n})();\n`;
});

const destination = path.join(root, 'app', 'bundle.js');
const output = chunks.join('');
try {
  new vm.Script(output, { filename: 'app/bundle.js' });
} catch (error) {
  const hint = babelPath ? '' : ' Pass a Babel Standalone path as the first argument for JSX sources.';
  throw new Error(`Bundle syntax validation failed before write: ${error.message}.${hint}`);
}
fs.writeFileSync(destination, output, 'utf8');
process.stdout.write(`Built ${path.relative(root, destination)} from ${files.length} files.\n`);

