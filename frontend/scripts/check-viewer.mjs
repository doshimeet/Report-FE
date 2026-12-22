// The product viewer (src/product-viewer) is shared with other products, which must not get the editor with
// it. This follows every import from it, at any depth, and fails when one reaches a file that is not on the
// list. `--list` prints the files that go into the shared package. Runs with `npm run lint`.

import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const SRC = resolve(dirname(fileURLToPath(import.meta.url)), "../src");
const APP = "development-dataworkbench";
const ALLOWED = [
  /^product-viewer\//,
  /^components\/ui\//,
  new RegExp(`^${APP}/domain/`),
  new RegExp(`^${APP}/features/widgets/((bar|line|map|pie|scatter|stat|stats|table)-widget\\.tsx|series-table\\.ts)$`),
  new RegExp(`^${APP}/features/widget-shell/(section-style|element-caption)\\.ts$`),
  new RegExp(`^${APP}/platform/messages\\.ts$`),
  // Which mode the app was built in. The texts read it. No calls and no state.
  new RegExp(`^${APP}/(live/mode|services/config)\\.ts$`),
];

function fileOf(name, from) {
  const base = name.startsWith("@/") ? join(SRC, name.slice(2)) : name.startsWith(".") ? resolve(dirname(from), name) : null;
  if (!base) return null; // A package.
  const found = [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts"), join(base, "index.tsx")].find(
    (path) => existsSync(path) && statSync(path).isFile()
  );
  if (!found) throw new Error(`${relative(SRC, from)}: cannot find ${name}`);
  return found;
}

/** What a file imports when it runs. Types are erased, so they bring nothing with them. */
function importsOf(path) {
  const names = [];
  const visit = (node) => {
    if (ts.isImportDeclaration(node)) {
      const clause = node.importClause;
      const named = clause?.namedBindings;
      const typesOnly =
        clause?.isTypeOnly ||
        (clause && !clause.name && named && ts.isNamedImports(named) && named.elements.length > 0 && named.elements.every((one) => one.isTypeOnly));
      if (!typesOnly) names.push(node.moduleSpecifier.text);
    } else if (ts.isExportDeclaration(node) && node.moduleSpecifier && !node.isTypeOnly) {
      names.push(node.moduleSpecifier.text);
    } else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword && ts.isStringLiteral(node.arguments[0])) {
      names.push(node.arguments[0].text);
    }
    ts.forEachChild(node, visit);
  };
  visit(ts.createSourceFile(path, readFileSync(path, "utf8"), ts.ScriptTarget.Latest, true));
  return names;
}

const start = join(SRC, "product-viewer/index.ts");
const cameFrom = new Map([[start, null]]);
const bad = [];
for (const path of cameFrom.keys()) {
  if (!ALLOWED.some((rule) => rule.test(relative(SRC, path)))) {
    bad.push(path); // Not followed further: the first step out is the one to fix.
    continue;
  }
  if (!/\.tsx?$/.test(path)) continue;
  for (const name of importsOf(path)) {
    const file = fileOf(name, path);
    if (file && !cameFrom.has(file)) cameFrom.set(file, path);
  }
}

if (process.argv.includes("--list")) for (const path of [...cameFrom.keys()].sort()) console.log(relative(SRC, path));
for (const path of bad) {
  const trail = [];
  for (let at = path; at; at = cameFrom.get(at)) trail.unshift(relative(SRC, at));
  console.error(`The viewer reaches the workbench's own code:\n  ${trail.join("\n  -> ")}`);
}
if (bad.length) process.exit(1);
console.log(`Viewer imports: ${cameFrom.size} files, none from the editor.`);
