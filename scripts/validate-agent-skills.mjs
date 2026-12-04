import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

const root = join(process.cwd(), '.agents', 'skills');
const errors = [];
const entries = await readdir(root, { withFileTypes: true }).catch(() => []);

for (const entry of entries) {
  if (!entry.isDirectory()) continue;
  const file = join(root, entry.name, 'SKILL.md');
  let content;
  try {
    content = await readFile(file, 'utf8');
  } catch {
    errors.push(`${entry.name}: missing SKILL.md`);
    continue;
  }
  const frontmatter = content.match(/^---\s*\n([\s\S]*?)\n---\s*\n/);
  if (!frontmatter) {
    errors.push(`${entry.name}: missing YAML frontmatter`);
    continue;
  }
  const name = frontmatter[1].match(/^name:\s*([a-z0-9-]+)\s*$/m)?.[1];
  const description = frontmatter[1].match(/^description:\s*(.+)$/m)?.[1]?.trim();
  if (!name) errors.push(`${entry.name}: invalid or missing name`);
  if (name && name !== entry.name) errors.push(`${entry.name}: name must match folder (found ${name})`);
  if (name && (name.length > 64 || name.startsWith('-') || name.endsWith('-') || name.includes('--'))) errors.push(`${entry.name}: invalid name format`);
  if (!description || description.length > 1024) errors.push(`${entry.name}: description missing or longer than 1024 characters`);
}
if (errors.length) {
  console.error(errors.join('\n'));
  process.exitCode = 1;
} else {
  console.log(`Validated ${entries.filter(entry => entry.isDirectory()).length} Agent Skills.`);
}
