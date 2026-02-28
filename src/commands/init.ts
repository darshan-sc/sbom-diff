import * as fs from 'fs';
import * as path from 'path';
import chalk from 'chalk';
import { isGitRepo } from '../git';
import { detectManifests } from '../parsers';
import { saveConfig, configExists } from '../config';

function scanFiles(dir: string, maxDepth: number, depth = 0): string[] {
  if (depth > maxDepth) return [];
  const results: string[] = [];
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return [];
  }

  for (const entry of entries) {
    const name = entry.name;
    // Skip hidden dirs, node_modules, dist, etc.
    if (name.startsWith('.') || name === 'node_modules' || name === 'dist') continue;

    const fullPath = path.join(dir, name);
    const relativePath = path.relative(process.cwd(), fullPath);

    if (entry.isDirectory()) {
      results.push(...scanFiles(fullPath, maxDepth, depth + 1));
    } else {
      results.push(relativePath);
    }
  }

  return results;
}

export async function initCommand(options: { force?: boolean }): Promise<void> {
  if (!isGitRepo()) {
    console.error(chalk.red('Error: not a git repository'));
    process.exit(1);
  }

  if (configExists() && !options.force) {
    console.error(chalk.yellow('.sbom-diff.json already exists. Use --force to overwrite.'));
    process.exit(1);
  }

  console.log(chalk.blue('Scanning for manifest files...'));

  const files = scanFiles(process.cwd(), 3);
  const manifests = detectManifests(files);

  if (manifests.length === 0) {
    console.log(chalk.yellow('No supported manifest files detected.'));
    console.log('Supported: package-lock.json, yarn.lock, pnpm-lock.yaml, poetry.lock, requirements.txt');
    process.exit(0);
  }

  console.log(chalk.green(`\nDetected ${manifests.length} manifest(s):\n`));
  for (const m of manifests) {
    console.log(`  ${chalk.cyan(m.path)} ${chalk.gray(`(${m.parser} / ${m.ecosystem})`)}`);
  }

  saveConfig(manifests);
  console.log(chalk.green('\nWrote .sbom-diff.json'));
}
