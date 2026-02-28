import { Component, Parser } from '../types';

interface LockV2Package {
  version?: string;
  license?: string;
  dev?: boolean;
  dependencies?: Record<string, unknown>;
}

interface LockV1Dependency {
  version?: string;
  dependencies?: Record<string, LockV1Dependency>;
}

interface PackageLock {
  lockfileVersion?: number;
  packages?: Record<string, LockV2Package>;
  dependencies?: Record<string, LockV1Dependency>;
}

function parseV2(lock: PackageLock): Component[] {
  const components: Component[] = [];
  const packages = lock.packages ?? {};
  for (const [rawName, pkg] of Object.entries(packages)) {
    if (!rawName) continue; // skip root entry ""
    const name = rawName.replace(/^node_modules\//, '').replace(/\/node_modules\//g, '/');
    if (!pkg.version) continue;
    components.push({
      name,
      version: pkg.version,
      ecosystem: 'npm',
      license: pkg.license,
      isDev: pkg.dev ?? false,
    });
  }
  return components;
}

function flattenV1(deps: Record<string, LockV1Dependency>, out: Component[]): void {
  for (const [name, dep] of Object.entries(deps)) {
    if (dep.version) {
      out.push({ name, version: dep.version, ecosystem: 'npm' });
    }
    if (dep.dependencies) {
      flattenV1(dep.dependencies, out);
    }
  }
}

export const npmParser: Parser = {
  name: 'package-lock',
  ecosystem: 'npm',
  filenames: ['package-lock.json'],
  parse(content: string): Component[] {
    let lock: PackageLock;
    try {
      lock = JSON.parse(content) as PackageLock;
    } catch {
      return [];
    }
    const version = lock.lockfileVersion ?? 1;
    if (version >= 2 && lock.packages) {
      return parseV2(lock);
    }
    const out: Component[] = [];
    if (lock.dependencies) {
      flattenV1(lock.dependencies, out);
    }
    return out;
  },
};
