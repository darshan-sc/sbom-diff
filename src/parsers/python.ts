import { Component, Parser } from '../types';

function normalizePyPIName(name: string): string {
  return name.replace(/_/g, '-').toLowerCase();
}

function parseRequirements(content: string): Component[] {
  const components: Component[] = [];
  for (const rawLine of content.split('\n')) {
    const line = rawLine.trim();
    // Skip comments and blank lines
    if (!line || line.startsWith('#') || line.startsWith('-')) continue;

    // Strip inline comment
    const withoutComment = line.split('#')[0].trim();
    // Strip environment markers (after ;)
    const withoutMarkers = withoutComment.split(';')[0].trim();

    // Match == or ~= pinned versions
    const match = withoutMarkers.match(/^([A-Za-z0-9_.\-[\]]+)\s*(==|~=)\s*([^\s,]+)/);
    if (match) {
      components.push({
        name: normalizePyPIName(match[1]),
        version: match[3],
        ecosystem: 'pypi',
      });
    }
  }
  return components;
}

function parsePoetryLock(content: string): Component[] {
  const components: Component[] = [];
  const blocks = content.split('[[package]]').slice(1);

  for (const block of blocks) {
    const nameMatch = block.match(/\bname\s*=\s*"([^"]+)"/);
    const versionMatch = block.match(/\bversion\s*=\s*"([^"]+)"/);
    const licenseMatch = block.match(/\blicense\s*=\s*"([^"]+)"/);

    if (nameMatch && versionMatch) {
      components.push({
        name: normalizePyPIName(nameMatch[1]),
        version: versionMatch[1],
        ecosystem: 'pypi',
        license: licenseMatch?.[1],
      });
    }
  }

  return components;
}

export const poetryParser: Parser = {
  name: 'poetry',
  ecosystem: 'pypi',
  filenames: ['poetry.lock'],
  parse: parsePoetryLock,
};

export const requirementsParser: Parser = {
  name: 'requirements',
  ecosystem: 'pypi',
  filenames: ['requirements.txt'],
  parse: parseRequirements,
};
