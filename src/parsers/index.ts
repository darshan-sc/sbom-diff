import { Ecosystem, ManifestConfig, Parser } from '../types';
import { npmParser } from './npm';
import { yarnParser } from './yarn';
import { pnpmParser } from './pnpm';
import { poetryParser, requirementsParser } from './python';

// Ordered by preference: lock files before plain manifests
export const PARSERS: Parser[] = [
  npmParser,
  yarnParser,
  pnpmParser,
  poetryParser,
  requirementsParser,
];

export function getParserByName(name: string): Parser | undefined {
  return PARSERS.find((p) => p.name === name);
}

export function detectManifests(files: string[]): ManifestConfig[] {
  const fileSet = new Set(files.map((f) => f.split('/').pop() ?? f));
  const foundEcosystems = new Set<Ecosystem>();
  const manifests: ManifestConfig[] = [];

  for (const parser of PARSERS) {
    if (foundEcosystems.has(parser.ecosystem)) continue;

    for (const filename of parser.filenames) {
      // Find matching file in full paths
      const match = files.find((f) => f === filename || f.endsWith(`/${filename}`));
      if (match) {
        manifests.push({
          path: match,
          ecosystem: parser.ecosystem,
          parser: parser.name,
        });
        foundEcosystems.add(parser.ecosystem);
        break;
      }
    }
  }

  // Suppress unused variable warning
  void fileSet;

  return manifests;
}
