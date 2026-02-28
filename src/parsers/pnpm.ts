import { Component, Parser } from '../types';

export const pnpmParser: Parser = {
  name: 'pnpm',
  ecosystem: 'npm',
  filenames: ['pnpm-lock.yaml'],
  parse(content: string): Component[] {
    const components: Component[] = [];
    const seen = new Set<string>();
    const lines = content.split('\n');

    let inPackages = false;

    for (const line of lines) {
      if (line === 'packages:') {
        inPackages = true;
        continue;
      }
      // New top-level section ends packages block
      if (inPackages && /^\w/.test(line) && !line.startsWith(' ')) {
        inPackages = false;
        continue;
      }
      if (!inPackages) continue;

      // v6: "  name@version:" format (2 spaces indent)
      const v6Match = line.match(/^  '?(@?[^@'/][^@]*)@([^:'\s]+)'?:/);
      if (v6Match) {
        const name = v6Match[1];
        const version = v6Match[2];
        const key = `${name}@${version}`;
        if (!seen.has(key)) {
          seen.add(key);
          components.push({ name, version, ecosystem: 'npm' });
        }
        continue;
      }

      // v5: "  /name/version:" format
      const v5Match = line.match(/^  \/?(@?[^/\s][^/]*)\/([^/:'\s]+):/);
      if (v5Match) {
        const name = v5Match[1];
        const version = v5Match[2];
        const key = `${name}@${version}`;
        if (!seen.has(key)) {
          seen.add(key);
          components.push({ name, version, ecosystem: 'npm' });
        }
      }
    }

    return components;
  },
};
