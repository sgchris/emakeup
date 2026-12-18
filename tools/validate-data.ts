import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { collectGameData } from '../src/data/loader';
import { formatIssue, type Issue } from '../src/data/validate';

export async function runValidateData(publicDir: string): Promise<{ ok: boolean; lines: string[] }> {
  const readJson = async (p: string) => JSON.parse(await fs.promises.readFile(path.join(publicDir, p), 'utf8')) as unknown;
  const { data, issues } = await collectGameData(readJson);
  const all: Issue[] = [...issues];

  if (data) {
    const exists = (rel: string) => fs.existsSync(path.join(publicDir, rel));
    const check = (file: string, p: string, rel: string) => {
      if (!exists(rel)) all.push({ file, path: p, message: `missing file "${rel}"`, severity: 'fatal' });
    };
    data.categories.forEach((c, i) => check('data/categories.json', `categories[${i}].icon`, c.icon));
    for (const d of data.dolls) {
      const file = `data/dolls/${d.id}.json`;
      check(file, 'portrait', d.portrait);
      d.base.forEach((b, i) => b.parts.forEach((p, k) => check(file, `base[${i}].parts[${k}].src`, p.src)));
      d.items.forEach((it, i) => {
        check(file, `items[${i}].thumb`, it.thumb);
        it.parts.forEach((p, k) => check(file, `items[${i}].parts[${k}].src`, p.src));
      });
    }
  }

  if (all.length > 0) return { ok: false, lines: all.map(formatIssue) };
  const items = data!.dolls.reduce((n, d) => n + d.items.length, 0);
  return { ok: true, lines: [`OK: ${data!.dolls.length} dolls, ${data!.categories.length} categories, ${items} items`] };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { ok, lines } = await runValidateData(path.resolve('public'));
  for (const l of lines) (ok ? console.log : console.error)(l);
  process.exitCode = ok ? 0 : 1;
}
