import * as fs from 'fs';
import * as path from 'path';
import chalk from 'chalk';
import { gitResolveRef, gitShortRef, gitShow, gitListFiles, isGitRepo } from '../git';
import { loadConfig } from '../config';
import { detectManifests, getParserByName } from '../parsers';
import { diffComponents } from '../diff';
import { queryVulnerabilities } from '../vuln';
import { generateMarkdown } from '../reporters/markdown';
import { generateJSON } from '../reporters/json';
import { Component, ManifestConfig, SBOMDiff, Vulnerability } from '../types';

const SEVERITY_ORDER: Record<string, number> = {
  CRITICAL: 0,
  HIGH: 1,
  MEDIUM: 2,
  LOW: 3,
  UNKNOWN: 4,
};

function severityLevel(s: string): number {
  return SEVERITY_ORDER[s] ?? 4;
}

function parseComponents(manifest: ManifestConfig, content: string): Component[] {
  const parser = getParserByName(manifest.parser);
  if (!parser) {
    console.warn(chalk.yellow(`Unknown parser "${manifest.parser}" for ${manifest.path}, skipping`));
    return [];
  }
  return parser.parse(content);
}

export interface CompareOptions {
  base: string;
  head: string;
  output: string;
  format: 'markdown' | 'json' | 'all';
  skipVulns: boolean;
  failOn?: string;
}

export async function compareCommand(options: CompareOptions): Promise<void> {
  if (!isGitRepo()) {
    console.error(chalk.red('Error: not a git repository'));
    process.exit(1);
  }

  // Validate refs
  const baseResolved = gitResolveRef(options.base);
  if (!baseResolved) {
    console.error(chalk.red(`Error: cannot resolve base ref "${options.base}"`));
    process.exit(1);
  }
  const headResolved = gitResolveRef(options.head);
  if (!headResolved) {
    console.error(chalk.red(`Error: cannot resolve head ref "${options.head}"`));
    process.exit(1);
  }

  const baseShort = gitShortRef(options.base);
  const headShort = gitShortRef(options.head);

  // Load or auto-detect config
  let manifests: ManifestConfig[];
  const config = loadConfig();
  if (config) {
    manifests = config.manifests;
    console.log(chalk.gray(`Using .sbom-diff.json (${manifests.length} manifest(s))`));
  } else {
    console.log(chalk.gray('No .sbom-diff.json found, auto-detecting from HEAD...'));
    const headFiles = gitListFiles(options.head);
    manifests = detectManifests(headFiles);
    if (manifests.length === 0) {
      console.error(chalk.red('No supported manifest files found. Run `sbom-diff init` first.'));
      process.exit(1);
    }
  }

  // Parse components from both refs
  const baseComponents: Component[] = [];
  const headComponents: Component[] = [];

  for (const manifest of manifests) {
    const baseContent = gitShow(options.base, manifest.path);
    const headContent = gitShow(options.head, manifest.path);

    if (baseContent) {
      baseComponents.push(...parseComponents(manifest, baseContent));
    } else {
      console.warn(chalk.yellow(`Warning: ${manifest.path} not found at ${options.base}`));
    }

    if (headContent) {
      headComponents.push(...parseComponents(manifest, headContent));
    } else {
      console.warn(chalk.yellow(`Warning: ${manifest.path} not found at ${options.head}`));
    }
  }

  console.log(chalk.gray(`Base: ${baseComponents.length} packages, Head: ${headComponents.length} packages`));

  // Diff
  const diffResult = diffComponents(baseComponents, headComponents, baseShort, headShort);

  // Vulnerability check
  let vulns: Vulnerability[] = [];
  if (!options.skipVulns) {
    // Query added + updated (toVersion) components
    const toQuery: Component[] = [
      ...diffResult.added,
      ...diffResult.updated.map((u) => ({
        name: u.name,
        version: u.toVersion,
        ecosystem: u.ecosystem,
      })),
    ];

    if (toQuery.length > 0) {
      console.log(chalk.gray(`Querying OSV.dev for ${toQuery.length} package(s)...`));
      const vulnMap = await queryVulnerabilities(toQuery);
      for (const vulnList of vulnMap.values()) {
        vulns.push(...vulnList);
      }
    }
  }

  const sbomDiff: SBOMDiff = {
    ...diffResult,
    vulnerabilities: vulns,
    generatedAt: new Date().toISOString(),
  };

  // Terminal summary
  console.log('');
  console.log(chalk.bold(`SBOM Diff: ${chalk.cyan(baseShort)} → ${chalk.cyan(headShort)}`));
  console.log('');
  console.log(`  ${chalk.green('+')} Added:          ${diffResult.added.length}`);
  console.log(`  ${chalk.red('-')} Removed:        ${diffResult.removed.length}`);
  console.log(`  ${chalk.yellow('~')} Updated:        ${diffResult.updated.length}`);
  console.log(`  ${chalk.magenta('!')} License Changes: ${diffResult.licenseChanged.length}`);
  console.log(`  ${chalk.red('!')} Vulnerabilities: ${vulns.length}`);
  console.log('');

  if (vulns.length > 0) {
    const bySeverity: Record<string, number> = {};
    for (const v of vulns) {
      bySeverity[v.severity] = (bySeverity[v.severity] ?? 0) + 1;
    }
    for (const [sev, count] of Object.entries(bySeverity).sort(
      (a, b) => severityLevel(a[0]) - severityLevel(b[0])
    )) {
      console.log(`    ${sev}: ${count}`);
    }
    console.log('');
  }

  // Write reports
  const outputBase = options.output;
  if (options.format === 'markdown' || options.format === 'all') {
    const mdPath = `${outputBase}.md`;
    fs.writeFileSync(mdPath, generateMarkdown(sbomDiff), 'utf8');
    console.log(chalk.green(`Wrote ${mdPath}`));
  }
  if (options.format === 'json' || options.format === 'all') {
    const jsonPath = `${outputBase}.json`;
    fs.writeFileSync(jsonPath, generateJSON(sbomDiff), 'utf8');
    console.log(chalk.green(`Wrote ${jsonPath}`));
  }

  // Fail-on logic
  if (options.failOn && vulns.length > 0) {
    const threshold = severityLevel(options.failOn.toUpperCase());
    const failing = vulns.filter((v) => severityLevel(v.severity) <= threshold);
    if (failing.length > 0) {
      console.error(
        chalk.red(`\nFailing: found ${failing.length} vulnerability(ies) at or above ${options.failOn}`)
      );
      process.exit(1);
    }
  }
}
