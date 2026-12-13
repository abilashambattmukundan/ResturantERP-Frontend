import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const apps = ['management', 'pos', 'waiter', 'kitchen', 'token-display', 'online-ordering', 'operations', 'hrms'];
const main = fs.readFileSync(path.join(root, 'src/main.tsx'), 'utf8');
if (main.includes("from './App'") || main.includes("from \"./App\"")) {
  throw new Error('The bootstrap must not import the legacy all-app router.');
}
for (const app of apps) {
  const entryPath = path.join(root, 'src/apps', app, 'App.tsx');
  if (!fs.existsSync(entryPath)) throw new Error('Missing isolated app entry: ' + app);
  const source = fs.readFileSync(entryPath, 'utf8');
  const featureImports = [...source.matchAll(/from\s+['"]([^'"]*features\/([^/'"]+)[^'"]*)['"]/g)];
  for (const match of featureImports) {
    if (match[2] !== app) {
      throw new Error(app + ' app imports another feature: ' + match[1]);
    }
  }
  const loader = new RegExp("import\\(['\"]\\./apps/" + app.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\$&') + "/App['\"]\\)");
  if (!loader.test(main)) throw new Error('Bootstrap has no compile-time loader for ' + app);
}
for (const file of ['src/shared/components/AppFrame.tsx', 'src/shared/components/WorkspaceDashboard.tsx']) {
  const source = fs.readFileSync(path.join(root, file), 'utf8');
  if (/from\s+['"][^'"]*features\//.test(source)) throw new Error(file + ' must not import a feature module.');
}
console.log('Application isolation source guard passed for all eight application entrypoints.');
