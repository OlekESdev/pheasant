import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

// Windows nie odróżnia wielkości liter: „Glossary.tsx” i „glossary.ts” w jednym folderze to dla importu ten sam plik.
describe('nazwy plików', () => {
  it('w żadnym folderze nie ma dwóch modułów różniących się tylko wielkością liter', () => {
    const clashes: string[] = [];
    const walk = (dir: string) => {
      const seen = new Map<string, string>();
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) {
          if (e.name !== 'node_modules') walk(full);
          continue;
        }
        const m = /^(.*?)\.(tsx?|jsx?|mts|json|css)$/.exec(e.name);
        if (!m || /\.test$/.test(m[1]!)) continue;
        // pliki-zaślepki po usuniętych modułach (most do komputera użytkownika nie umie kasować plików)
        if (fs.statSync(full).size < 200 && fs.readFileSync(full, 'utf8').includes('@usuniety')) continue;
        const key = m[1]!.toLowerCase();
        const prev = seen.get(key);
        if (prev && prev !== m[1]) clashes.push(`${dir}: ${prev} / ${e.name}`);
        seen.set(key, m[1]!);
      }
    };
    walk(path.resolve(__dirname, '..', 'src'));
    walk(path.resolve(__dirname));
    expect(clashes).toEqual([]);
  });
});
