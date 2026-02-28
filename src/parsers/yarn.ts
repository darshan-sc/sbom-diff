import { Component, Parser } from '../types';

function parseYarnV1(content: string): Component[] {
  const components: Component[] = [];
  const lines = content.split('\n');
  let currentName: string | null = null;

  for (const line of lines) {
    // Header lines end with ":"
    if (/^"?[^#\s].*:$/.test(line.trim())) {
      // Extract package name (before @version specifier)
      const header = line.trim().replace(/:$/, '');
      // Could be: "name@version, name@version2": or name@version:
      // Extract the base name (before first @, but skip scoped @ prefix)
      const firstEntry = header.split(',')[0].trim().replace(/^"|"$/g, '');
      const atIndex = firstEntry.lastIndexOf('@');
      if (atIndex > 0) {
        currentName = firstEntry.slice(0, atIndex);
      } else {
        currentName = null;
      }
    } else if (currentName && /^\s+version\s+"/.test(line)) {
      const match = line.match(/version\s+"([^"]+)"/);
      if (match) {
        components.push({ name: currentName, version: match[1], ecosystem: 'npm' });
        currentName = null;
      }
    }
  }

  return components;
}

function parseYarnBerry(content: string): Component[] {
  const components: Component[] = [];
  const lines = content.split('\n');
  let currentName: string | null = null;

  for (const line of lines) {
    if (/^"[^"]+@[^"]+":/.test(line) || /^[^#\s"][^@\s]*@[^:]+:$/.test(line)) {
      const header = line.trim().replace(/:$/, '').replace(/^"|"$/g, '');
      const firstEntry = header.split(',')[0].trim();
      const atIndex = firstEntry.lastIndexOf('@');
      if (atIndex > 0) {
        currentName = firstEntry.slice(0, atIndex);
      } else {
        currentName = null;
      }
    } else if (currentName && /^\s+version:\s+/.test(line)) {
      const match = line.match(/version:\s+(.+)/);
      if (match) {
        components.push({ name: currentName, version: match[1].trim(), ecosystem: 'npm' });
        currentName = null;
      }
    }
  }

  return components;
}

export const yarnParser: Parser = {
  name: 'yarn',
  ecosystem: 'npm',
  filenames: ['yarn.lock'],
  parse(content: string): Component[] {
    const isBerry = content.includes('__metadata:');
    return isBerry ? parseYarnBerry(content) : parseYarnV1(content);
  },
};
