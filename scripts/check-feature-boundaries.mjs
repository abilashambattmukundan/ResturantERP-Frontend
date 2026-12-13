import fs from 'node:fs';
import path from 'node:path';

const sourceRoot = path.resolve('src');
const featureRoot = path.join(sourceRoot, 'features');
const featureNames = ['management', 'pos', 'waiter', 'kitchen', 'token-display', 'online-ordering', 'operations', 'hrms'];
const errors = [];

function walk(directory) {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(directory, entry.name);
    return entry.isDirectory() ? walk(fullPath) : /\.(ts|tsx)$/.test(entry.name) ? [fullPath] : [];
  });
}

for (const feature of featureNames) {
  if (!fs.existsSync(path.join(featureRoot, feature))) errors.push(`Missing feature folder: ${feature}`);
}

for (const file of walk(sourceRoot)) {
  const relative = path.relative(sourceRoot, file).split(path.sep);
  const owner = relative[0] === 'features' ? relative[1] : null;
  const source = fs.readFileSync(file, 'utf8');
  if (source.includes('lib/services/restaurant')) errors.push(`Legacy monolithic service import: ${path.relative(process.cwd(), file)}`);

  const imports = [...source.matchAll(/(?:from\\s*|import\\s*)['"]([^'"]+)['"]/g)].map((match) => match[1]);
  for (const specifier of imports) {
    if (!specifier.startsWith('.')) continue;
    const target = path.resolve(path.dirname(file), specifier);
    const targetRelative = path.relative(featureRoot, target);
    if (targetRelative.startsWith('..') || path.isAbsolute(targetRelative)) continue;
    const targetFeature = targetRelative.split(path.sep)[0];
    if (owner && targetFeature && targetFeature !== owner) {
      errors.push(`Cross-feature dependency: ${path.relative(process.cwd(), file)} -> ${specifier}`);
    }
    if (relative[0] === 'shared' && targetRelative && !targetRelative.startsWith('..')) {
      errors.push(`Shared code must not depend on a feature: ${path.relative(process.cwd(), file)} -> ${specifier}`);
    }
  }
}

if (errors.length) {
  console.error('Feature boundary check failed:');
  for (const error of errors) console.error(' - ' + error);
  process.exit(1);
}
console.log('Feature boundaries verified for all eight applications.');
