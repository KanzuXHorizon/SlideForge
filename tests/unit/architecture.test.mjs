import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { test } from 'node:test';
import ts from 'typescript';

const workspace = new Map();
for (const root of ['apps', 'packages']) {
  for (const name of readdirSync(root)) {
    const folder = resolve(root, name);
    const manifest = join(folder, 'package.json');
    if (existsSync(manifest)) workspace.set(JSON.parse(readFileSync(manifest, 'utf8')).name, folder);
  }
}
const boundaries = new Map();
for (const line of readFileSync('docs/REPOSITORY.md', 'utf8').split(/\r?\n/u)) {
  const match = /^\| `(?:apps|packages)\/([^\x60]+)` \| [^|]+ \| ([^|]+?) \|$/u.exec(line);
  if (match) boundaries.set(match[1], match[2] === 'none' ? [] : match[2].split(', '));
}

function* sources(folder) {
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) yield* sources(path);
    else if (/\.tsx?$/u.test(entry.name)) yield path;
  }
}

test('workspace dependencies obey the documented graph and cross only public indexes', () => {
  assert.ok(workspace.size > 0 && boundaries.size > 0);
  const graph = new Map();
  for (const [name, folder] of workspace) {
    const allowed = boundaries.get(name.split('/')[1]);
    assert.ok(allowed, `Missing boundary for ${name}`);
    const manifest = JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8'));
    const dependencies = Object.keys({ ...manifest.dependencies, ...manifest.devDependencies }).filter((dependency) => dependency.startsWith('@slideforge/'));
    for (const dependency of dependencies) {
      assert.ok(workspace.has(dependency), `Unresolved workspace package ${dependency}`);
      const isPackage = relative(resolve('packages'), workspace.get(dependency)).split(sep).length === 1;
      assert.ok(allowed.includes(dependency.split('/')[1]) || (allowed.includes('above packages') && isPackage && dependency !== name), `${name} may not depend on ${dependency}`);
    }
    graph.set(name, dependencies);
    for (const file of sources(join(folder, 'src'))) {
      const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
      function inspect(node) {
        const staticImport = ts.isImportDeclaration(node) || ts.isExportDeclaration(node);
        const dynamicImport = ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword;
        const module = staticImport ? node.moduleSpecifier : dynamicImport ? node.arguments[0] : undefined;
        if (module) {
          assert.ok(ts.isStringLiteral(module), `Use a literal import in ${file}`);
          const specifier = module.text;
          if (specifier.startsWith('.')) {
            const target = relative(folder, resolve(dirname(file), specifier));
            assert.ok(!target.startsWith('..' + sep) && target !== '..', `Cross-package relative import in ${file}: ${specifier}`);
          } else if (specifier.startsWith('@slideforge/')) {
            assert.ok(dependencies.includes(specifier), `Undeclared or deep import in ${file}: ${specifier}`);
            assert.ok(workspace.get(specifier) !== folder, `Self-import in ${file}`);
          }
        }
        ts.forEachChild(node, inspect);
      }
      inspect(source);
    }
  }
  function visit(name, path = []) {
    assert.ok(!path.includes(name), `Cycle: ${[...path, name].join(' -> ')}`);
    for (const dependency of graph.get(name)) visit(dependency, [...path, name]);
  }
  for (const name of graph.keys()) visit(name);
});
