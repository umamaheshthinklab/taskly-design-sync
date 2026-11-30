// Cloudflare Worker: receives the Figma webhook and starts the GitHub Action.
//
// Secrets (set with `npx wrangler secret put <NAME>`):
//   FIGMA_WEBHOOK_PASSCODE  same value you used when registering the webhook
//   GITHUB_TOKEN            fine-grained token for the repo, "Contents: read and write"
// Var (in wrangler.toml):
//   GITHUB_REPO             owner/repo

export default {
  async fetch(request, env) {
    if (request.method !== 'POST') {
      return new Response('Taskly design-sync receiver is running.', { status: 200 });
    }

    let event;
    try {
      event = await request.json();
    } catch {
      return new Response('Bad JSON', { status: 400 });
    }

    // Only accept calls that know our shared passcode.
    if (!env.FIGMA_WEBHOOK_PASSCODE || event.passcode !== env.FIGMA_WEBHOOK_PASSCODE) {
      return new Response('Unauthorized', { status: 401 });
    }

    // Figma sends a PING when the webhook is created.
    if (event.event_type === 'PING') {
      return new Response('pong', { status: 200 });
    }

    if (event.event_type !== 'FILE_VERSION_UPDATE') {
      return new Response(`Ignored event ${event.event_type}`, { status: 200 });
    }

    const gh = await fetch(`https://api.github.com/repos/${env.GITHUB_REPO}/dispatches`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.GITHUB_TOKEN}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'taskly-design-sync-receiver',
        'X-GitHub-Api-Version': '2022-11-28',
      },
      body: JSON.stringify({
        event_type: 'figma-version-saved',
        client_payload: {
          file_key: event.file_key,
          file_name: event.file_name,
          version_label: event.label ?? '',
          version_description: event.description ?? '',
          saved_by: event.triggered_by?.handle ?? 'unknown',
        },
      }),
    });

    if (!gh.ok) {
      const detail = await gh.text();
      console.error('GitHub dispatch failed', gh.status, detail);
      return new Response('Failed to start GitHub Action', { status: 502 });
    }

    return new Response('Design sync started', { status: 200 });
  },
};
