import { SBOMDiff, Vulnerability } from '../types';

const SEVERITY_EMOJI: Record<string, string> = {
  CRITICAL: '🔴',
  HIGH: '🟠',
  MEDIUM: '🟡',
  LOW: '🔵',
  UNKNOWN: '⚪',
};

function severityOrder(s: string): number {
  return { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3, UNKNOWN: 4 }[s] ?? 5;
}

export function generateMarkdown(diff: SBOMDiff): string {
  const lines: string[] = [];

  lines.push(`# SBOM Diff Report`);
  lines.push('');
  lines.push(`**Base:** \`${diff.base}\`  `);
  lines.push(`**Head:** \`${diff.head}\`  `);
  lines.push(`**Generated:** ${diff.generatedAt}`);
  lines.push('');

  // Summary table
  lines.push('## Summary');
  lines.push('');
  lines.push('| Category | Count |');
  lines.push('|----------|-------|');
  lines.push(`| Added | ${diff.added.length} |`);
  lines.push(`| Removed | ${diff.removed.length} |`);
  lines.push(`| Updated | ${diff.updated.length} |`);
  lines.push(`| License Changes | ${diff.licenseChanged.length} |`);
  lines.push(`| Vulnerabilities | ${diff.vulnerabilities.length} |`);
  lines.push('');

  // Added
  if (diff.added.length > 0) {
    lines.push('## Added Dependencies');
    lines.push('');
    lines.push('| Name | Version | Ecosystem | License |');
    lines.push('|------|---------|-----------|---------|');
    for (const c of diff.added) {
      lines.push(`| ${c.name} | ${c.version} | ${c.ecosystem} | ${c.license ?? '—'} |`);
    }
    lines.push('');
  }

  // Removed
  if (diff.removed.length > 0) {
    lines.push('## Removed Dependencies');
    lines.push('');
    lines.push('| Name | Version | Ecosystem | License |');
    lines.push('|------|---------|-----------|---------|');
    for (const c of diff.removed) {
      lines.push(`| ${c.name} | ${c.version} | ${c.ecosystem} | ${c.license ?? '—'} |`);
    }
    lines.push('');
  }

  // Updated
  if (diff.updated.length > 0) {
    lines.push('## Updated Dependencies');
    lines.push('');
    lines.push('| Name | From | To | Ecosystem |');
    lines.push('|------|------|----|-----------|');
    for (const u of diff.updated) {
      lines.push(`| ${u.name} | ${u.fromVersion} | ${u.toVersion} | ${u.ecosystem} |`);
    }
    lines.push('');
  }

  // License Changes
  if (diff.licenseChanged.length > 0) {
    lines.push('## License Changes');
    lines.push('');
    lines.push('| Name | Version | Ecosystem | From | To |');
    lines.push('|------|---------|-----------|------|----|');
    for (const lc of diff.licenseChanged) {
      lines.push(`| ${lc.name} | ${lc.version} | ${lc.ecosystem} | ${lc.fromLicense} | ${lc.toLicense} |`);
    }
    lines.push('');
  }

  // Vulnerabilities
  if (diff.vulnerabilities.length > 0) {
    lines.push('## Vulnerabilities');
    lines.push('');

    const sorted = diff.vulnerabilities
      .slice()
      .sort((a, b) => severityOrder(a.severity) - severityOrder(b.severity));

    for (const v of sorted) {
      const emoji = SEVERITY_EMOJI[v.severity] ?? '⚪';
      lines.push(`### ${emoji} ${v.severity} — [${v.id}](${v.url}) in \`${v.component}@${v.version}\``);
      lines.push('');
      lines.push(`**Ecosystem:** ${v.ecosystem}  `);
      if (v.summary) lines.push(`**Summary:** ${v.summary}  `);
      if (v.aliases && v.aliases.length > 0) {
        lines.push(`**Aliases:** ${v.aliases.join(', ')}  `);
      }
      lines.push('');
    }
  }

  return lines.join('\n');
}
