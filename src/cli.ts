#!/usr/bin/env node
import { Command } from 'commander';
import { initCommand } from './commands/init';
import { compareCommand } from './commands/compare';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const { version } = require('../package.json') as { version: string };

const program = new Command();

program
  .name('sbom-diff')
  .description('Diff software dependency changes between two git refs')
  .version(version);

program
  .command('init')
  .description('Scan for manifest files and write .sbom-diff.json')
  .option('--force', 'overwrite existing .sbom-diff.json')
  .action(async (options: { force?: boolean }) => {
    await initCommand(options);
  });

program
  .command('compare')
  .description('Compare dependencies between two git refs and generate reports')
  .requiredOption('--base <ref>', 'base git ref (older)')
  .requiredOption('--head <ref>', 'head git ref (newer)')
  .option('--output <path>', 'output file base name (without extension)', 'sbom-diff')
  .option('--format <format>', 'output format: markdown, json, or all', 'all')
  .option('--skip-vulns', 'skip OSV.dev vulnerability check')
  .option('--fail-on <severity>', 'exit with code 1 if vulnerabilities at or above severity (CRITICAL|HIGH|MEDIUM|LOW)')
  .action(async (options: {
    base: string;
    head: string;
    output: string;
    format: string;
    skipVulns?: boolean;
    failOn?: string;
  }) => {
    const format = options.format as 'markdown' | 'json' | 'all';
    if (!['markdown', 'json', 'all'].includes(format)) {
      console.error(`Invalid format "${format}". Use markdown, json, or all.`);
      process.exit(1);
    }
    await compareCommand({
      base: options.base,
      head: options.head,
      output: options.output,
      format,
      skipVulns: options.skipVulns ?? false,
      failOn: options.failOn,
    });
  });

program.parse();
