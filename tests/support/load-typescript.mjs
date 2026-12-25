import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, posix } from 'node:path';
import ts from 'typescript';

const root = new URL('../../', import.meta.url);

// Compiles the given project files, and every project file they import, into a
// temporary folder that is removed on exit. Node's built-in TypeScript support
// only strips types, so it cannot run the HandType enum or the extensionless
// imports used in lib/.
export function loadTypeScript(...entries) {
  const directory = mkdtempSync(join(tmpdir(), 'ongdu-tests-'));
  process.on('exit', () => rmSync(directory, { recursive: true, force: true }));

  const compiled = new Set();
  const pending = [...entries];
  while (pending.length > 0) {
    const file = pending.pop();
    if (compiled.has(file)) continue;
    compiled.add(file);

    const { outputText } = ts.transpileModule(readFileSync(new URL(file, root), 'utf8'), {
      fileName: file,
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, rewriteRelativeImportExtensions: true },
    });
    const output = join(directory, file.replace(/\.ts$/, '.js'));
    mkdirSync(dirname(output), { recursive: true });
    writeFileSync(output, outputText);

    // Type-only imports are already gone from the compiled text.
    for (const [, request] of outputText.matchAll(/require\("(\.[^"]+)"\)/g)) {
      const base = posix.join(posix.dirname(file), request.replace(/\.js$/, ''));
      const source = [`${base}.ts`, `${base}/index.ts`].find(path => existsSync(new URL(path, root)));
      if (!source) throw new Error(`${file} imports ${request}, which the test loader cannot find`);
      pending.push(source);
    }
  }

  const require = createRequire(import.meta.url);
  return { directory, load: file => require(join(directory, file.replace(/\.ts$/, '.js'))) };
}
