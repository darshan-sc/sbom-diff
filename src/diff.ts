import { Component, ComponentUpdate, LicenseChange, SBOMDiff } from './types';

export function buildComponentMap(components: Component[]): Map<string, Component> {
  const map = new Map<string, Component>();
  for (const c of components) {
    map.set(`${c.ecosystem}:${c.name}`, c);
  }
  return map;
}

export function diffComponents(
  base: Component[],
  head: Component[],
  baseRef: string,
  headRef: string
): Omit<SBOMDiff, 'vulnerabilities' | 'generatedAt'> {
  const baseMap = buildComponentMap(base);
  const headMap = buildComponentMap(head);

  const added: Component[] = [];
  const removed: Component[] = [];
  const updated: ComponentUpdate[] = [];
  const licenseChanged: LicenseChange[] = [];

  // Find added and updated
  for (const [key, headComp] of headMap) {
    const baseComp = baseMap.get(key);
    if (!baseComp) {
      added.push(headComp);
    } else if (baseComp.version !== headComp.version) {
      updated.push({
        name: headComp.name,
        ecosystem: headComp.ecosystem,
        fromVersion: baseComp.version,
        toVersion: headComp.version,
        fromLicense: baseComp.license,
        toLicense: headComp.license,
      });
    } else if (
      baseComp.license !== undefined &&
      headComp.license !== undefined &&
      baseComp.license !== headComp.license
    ) {
      licenseChanged.push({
        name: headComp.name,
        ecosystem: headComp.ecosystem,
        version: headComp.version,
        fromLicense: baseComp.license,
        toLicense: headComp.license,
      });
    }
  }

  // Find removed
  for (const [key, baseComp] of baseMap) {
    if (!headMap.has(key)) {
      removed.push(baseComp);
    }
  }

  const sortByName = <T extends { name: string }>(arr: T[]): T[] =>
    arr.slice().sort((a, b) => a.name.localeCompare(b.name));

  return {
    base: baseRef,
    head: headRef,
    added: sortByName(added),
    removed: sortByName(removed),
    updated: sortByName(updated),
    licenseChanged: sortByName(licenseChanged),
  };
}
