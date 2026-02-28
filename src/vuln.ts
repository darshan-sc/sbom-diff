import { Component, Ecosystem, Vulnerability } from './types';

const OSV_BATCH_URL = 'https://api.osv.dev/v1/querybatch';
const CHUNK_SIZE = 500;

function osvEcosystem(eco: Ecosystem): string {
  return eco === 'npm' ? 'npm' : 'PyPI';
}

function parseSeverity(vuln: Record<string, unknown>): string {
  // Try database_specific.severity first
  const dbSpecific = vuln['database_specific'] as Record<string, unknown> | undefined;
  if (dbSpecific?.['severity']) {
    return String(dbSpecific['severity']).toUpperCase();
  }

  // Try CVSS v3 vector score
  const severity = vuln['severity'] as Array<Record<string, unknown>> | undefined;
  if (Array.isArray(severity)) {
    for (const s of severity) {
      if (s['type'] === 'CVSS_V3' && typeof s['score'] === 'string') {
        const score = parseFloat(s['score']);
        if (score >= 9.0) return 'CRITICAL';
        if (score >= 7.0) return 'HIGH';
        if (score >= 4.0) return 'MEDIUM';
        return 'LOW';
      }
    }
  }

  return 'UNKNOWN';
}

function chunk<T>(arr: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    chunks.push(arr.slice(i, i + size));
  }
  return chunks;
}

export async function queryVulnerabilities(
  components: Component[]
): Promise<Map<string, Vulnerability[]>> {
  const result = new Map<string, Vulnerability[]>();
  if (components.length === 0) return result;

  const queries = components.map((c) => ({
    package: { name: c.name, ecosystem: osvEcosystem(c.ecosystem) },
    version: c.version,
  }));

  const batches = chunk(queries, CHUNK_SIZE);
  const compBatches = chunk(components, CHUNK_SIZE);

  for (let bi = 0; bi < batches.length; bi++) {
    const batch = batches[bi];
    const batchComps = compBatches[bi];

    let responseData: Record<string, unknown>;
    try {
      const response = await fetch(OSV_BATCH_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ queries: batch }),
      });
      if (!response.ok) {
        console.warn(`Warning: OSV.dev returned ${response.status}, skipping vulnerability check`);
        return result;
      }
      responseData = (await response.json()) as Record<string, unknown>;
    } catch (err) {
      console.warn(`Warning: OSV.dev query failed: ${err instanceof Error ? err.message : err}`);
      return result;
    }

    const results = responseData['results'] as Array<Record<string, unknown>> | undefined;
    if (!Array.isArray(results)) continue;

    for (let i = 0; i < results.length; i++) {
      const comp = batchComps[i];
      const key = `${comp.ecosystem}:${comp.name}@${comp.version}`;
      const vulns = results[i]['vulns'] as Array<Record<string, unknown>> | undefined;
      if (!Array.isArray(vulns) || vulns.length === 0) continue;

      const mapped: Vulnerability[] = vulns.map((v) => ({
        id: String(v['id'] ?? ''),
        severity: parseSeverity(v),
        summary: String(v['summary'] ?? ''),
        component: comp.name,
        ecosystem: comp.ecosystem,
        version: comp.version,
        aliases: Array.isArray(v['aliases'])
          ? (v['aliases'] as string[]).map(String)
          : undefined,
        url: `https://osv.dev/vulnerability/${v['id']}`,
      }));

      result.set(key, mapped);
    }
  }

  return result;
}
