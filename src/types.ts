export type Ecosystem = 'npm' | 'pypi';

export interface Component {
  name: string;
  version: string;
  ecosystem: Ecosystem;
  license?: string;
  isDev?: boolean;
}

export interface ComponentUpdate {
  name: string;
  ecosystem: Ecosystem;
  fromVersion: string;
  toVersion: string;
  fromLicense?: string;
  toLicense?: string;
}

export interface LicenseChange {
  name: string;
  ecosystem: Ecosystem;
  version: string;
  fromLicense: string;
  toLicense: string;
}

export interface Vulnerability {
  id: string;
  severity: string;
  summary: string;
  component: string;
  ecosystem: Ecosystem;
  version: string;
  aliases?: string[];
  url: string;
}

export interface SBOMDiff {
  base: string;
  head: string;
  added: Component[];
  removed: Component[];
  updated: ComponentUpdate[];
  licenseChanged: LicenseChange[];
  vulnerabilities: Vulnerability[];
  generatedAt: string;
}

export interface ManifestConfig {
  path: string;
  ecosystem: Ecosystem;
  parser: string;
}

export interface Config {
  version: '1';
  manifests: ManifestConfig[];
}

export interface Parser {
  name: string;
  ecosystem: Ecosystem;
  filenames: string[];
  parse(content: string): Component[];
}
