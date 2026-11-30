// One-time setup: asks Figma to call the receiver whenever someone saves a
// named version of the design file ("Save to version history").
//
// Run (PowerShell):
//   $env:FIGMA_TOKEN="..."; $env:FIGMA_FILE_KEY="..."; $env:RECEIVER_URL="https://....workers.dev"; $env:FIGMA_WEBHOOK_PASSCODE="..."
//   node scripts/register-figma-webhook.mjs
//
// The token needs the "webhooks: write" scope.

const { FIGMA_TOKEN, FIGMA_FILE_KEY, RECEIVER_URL, FIGMA_WEBHOOK_PASSCODE } = process.env;

for (const [name, value] of Object.entries({ FIGMA_TOKEN, FIGMA_FILE_KEY, RECEIVER_URL, FIGMA_WEBHOOK_PASSCODE })) {
  if (!value) {
    console.error(`Missing env var: ${name}`);
    process.exit(1);
  }
}

const res = await fetch('https://api.figma.com/v2/webhooks', {
  method: 'POST',
  headers: { 'X-Figma-Token': FIGMA_TOKEN, 'Content-Type': 'application/json' },
  body: JSON.stringify({
    event_type: 'FILE_VERSION_UPDATE',
    context: 'file',
    context_id: FIGMA_FILE_KEY,
    endpoint: RECEIVER_URL,
    passcode: FIGMA_WEBHOOK_PASSCODE,
    description: 'Taskly design sync',
  }),
});

const body = await res.text();
if (!res.ok) {
  console.error(`Figma API ${res.status}: ${body}`);
  console.error('If this mentions plan or permission limits, use the manual "Run workflow" button instead (see README).');
  process.exit(1);
}
console.log('Webhook registered:', body);
