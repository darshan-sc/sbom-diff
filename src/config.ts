import * as fs from 'fs';
import * as path from 'path';
import { Config, ManifestConfig } from './types';

const CONFIG_FILE = '.sbom-diff.json';

export function loadConfig(): Config | null {
  const configPath = path.resolve(process.cwd(), CONFIG_FILE);
  if (!fs.existsSync(configPath)) return null;
  try {
    const content = fs.readFileSync(configPath, 'utf8');
    return JSON.parse(content) as Config;
  } catch {
    return null;
  }
}

export function saveConfig(manifests: ManifestConfig[]): void {
  const config: Config = { version: '1', manifests };
  const configPath = path.resolve(process.cwd(), CONFIG_FILE);
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2) + '\n', 'utf8');
}

export function configExists(): boolean {
  return fs.existsSync(path.resolve(process.cwd(), CONFIG_FILE));
}
