# Taskly – Figma → Website design sync

Edit text in Figma → save a version → Claude updates the website → PR → deploy.

```
Figma "Save to version history"
   │  webhook (FILE_VERSION_UPDATE)
   ▼
Cloudflare Worker  (receiver/)            checks passcode, starts the GitHub Action
   │  repository_dispatch
   ▼
GitHub Action  (.github/workflows/design-sync.yml)
   1. scripts/fetch-figma-content.mjs     reads named text layers from Figma
   2. Claude Code                          updates matching text in index.html
   3. Safety check                         fails if anything but synced text changed
   4. Opens a pull request                 with a before/after table
   │  merge
   ▼
GitHub Pages  (.github/workflows/deploy.yml)   site is live
```

## How design and code are linked

Each synced element in `index.html` has a key, and the Figma **text layer has the same name**:

| Figma text layer name | HTML |
|---|---|
| `hero.title` | `<h1 data-figma="hero.title">` |
| `hero.text` | `<p data-figma="hero.text">` |
| … | … |

All keys: `logo.text`, `nav.features`, `nav.pricing`, `nav.about`, `nav.signup`,
`hero.badge`, `hero.title`, `hero.text`, `hero.primary`, `hero.secondary`,
`feature1.title`, `feature1.text`, `feature2.title`, `feature2.text`, `feature3.title`, `feature3.text`.

Layers with other names are ignored, so designers can keep notes and drafts in the file.

## Setup

### 1. Figma
1. Build the Taskly page in a Figma file and **rename each text layer** to its key (double-click the layer name in the Layers panel).
2. Copy the file key from the URL: `figma.com/design/<FILE_KEY>/...`
3. Create a personal access token: Figma → Settings → Security → Personal access tokens.
   Scopes: **File content: read**, **File versions: read**, **Webhooks: write**.

### 2. GitHub repo settings
- **Settings → Secrets and variables → Actions → Secrets**
  - `FIGMA_TOKEN`
  - `ANTHROPIC_API_KEY` **or** `CLAUDE_CODE_OAUTH_TOKEN` (from `claude setup-token`)
- **Settings → Secrets and variables → Actions → Variables**
  - `FIGMA_FILE_KEY`
- **Settings → Actions → General → Workflow permissions**
  - Select **Read and write permissions**
  - Tick **Allow GitHub Actions to create and approve pull requests**
- **Settings → Pages → Source:** **GitHub Actions**

At this point you can already test with **Actions → Design sync → Run workflow**.

### 3. Webhook receiver (Cloudflare Worker)
```bash
cd receiver
npx wrangler login
npx wrangler secret put FIGMA_WEBHOOK_PASSCODE   # make up a long random string
npx wrangler secret put GITHUB_TOKEN             # fine-grained token: this repo, Contents: read and write
npx wrangler deploy                              # prints https://taskly-design-sync.<you>.workers.dev
```

### 4. Register the Figma webhook (once)
PowerShell:
```powershell
$env:FIGMA_TOKEN="..."; $env:FIGMA_FILE_KEY="..."; $env:RECEIVER_URL="https://taskly-design-sync.<you>.workers.dev"; $env:FIGMA_WEBHOOK_PASSCODE="same as step 3"
node scripts/register-figma-webhook.mjs
```
If your Figma plan doesn't allow webhooks, skip steps 3–4 and use the **Run workflow** button.

## Daily use (marketing)
1. Edit text in Figma.
2. File menu → **Save to version history**, give it a name like "Update hero text".
3. About 2 minutes later a PR appears with a before/after table. Merge it → site updates.

## Local test (no Figma account needed)
```bash
FIGMA_JSON_FILE=path/to/saved-figma.json node scripts/fetch-figma-content.mjs
```

## Never commit secrets
Tokens live only in GitHub Secrets and Cloudflare secrets. `.gitignore` blocks `.env` and `.dev.vars`.
