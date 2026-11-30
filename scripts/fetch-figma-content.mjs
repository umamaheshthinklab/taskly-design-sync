// Reads the Figma file and collects every TEXT layer whose name is a sync key
// (like "hero.title"). Writes { key: text } to .design-sync/figma-content.json.
//
// Env:
//   FIGMA_TOKEN      Figma personal access token (file content: read)
//   FIGMA_FILE_KEY   the key from figma.com/design/<FILE_KEY>/...
//   FIGMA_JSON_FILE  optional: read a saved Figma JSON instead of calling the API (for local tests)

import { mkdir, readFile, writeFile } from 'node:fs/promises';

const OUT_DIR = '.design-sync';
const OUT_FILE = `${OUT_DIR}/figma-content.json`;
// A sync key is "section.field", e.g. hero.title, feature1.text
const KEY_PATTERN = /^[a-z][a-z0-9_-]*(\.[a-z0-9_-]+)+$/i;

async function loadFigmaFile() {
  if (process.env.FIGMA_JSON_FILE) {
    return JSON.parse(await readFile(process.env.FIGMA_JSON_FILE, 'utf8'));
  }
  const { FIGMA_TOKEN, FIGMA_FILE_KEY } = process.env;
  if (!FIGMA_TOKEN || !FIGMA_FILE_KEY) {
    throw new Error('FIGMA_TOKEN and FIGMA_FILE_KEY must be set.');
  }
  const res = await fetch(`https://api.figma.com/v1/files/${FIGMA_FILE_KEY}`, {
    headers: { 'X-Figma-Token': FIGMA_TOKEN },
  });
  if (!res.ok) {
    throw new Error(`Figma API ${res.status}: ${await res.text()}`);
  }
  return res.json();
}

function collectTextLayers(node, found) {
  if (node.type === 'TEXT' && KEY_PATTERN.test(node.name.trim())) {
    const key = node.name.trim();
    if (key in found && found[key] !== node.characters) {
      console.warn(`Warning: "${key}" appears more than once in Figma with different text. Using the first one.`);
    } else {
      found[key] = node.characters;
    }
  }
  for (const child of node.children ?? []) collectTextLayers(child, found);
  return found;
}

const file = await loadFigmaFile();
const content = collectTextLayers(file.document, {});
const count = Object.keys(content).length;

if (count === 0) {
  console.error('No synced text layers found. Name your Figma text layers like "hero.title" (see README).');
  process.exit(1);
}

await mkdir(OUT_DIR, { recursive: true });
await writeFile(OUT_FILE, JSON.stringify(content, null, 2) + '\n');
console.log(`Found ${count} synced text layers in "${file.name ?? 'Figma file'}" → ${OUT_FILE}`);
