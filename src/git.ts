import { execSync } from 'child_process';

function exec(cmd: string): string | null {
  try {
    return execSync(cmd, { stdio: ['pipe', 'pipe', 'pipe'] }).toString().trim();
  } catch {
    return null;
  }
}

export function gitShow(ref: string, filePath: string): string | null {
  return exec(`git show "${ref}:${filePath}"`);
}

export function gitListFiles(ref: string): string[] {
  const out = exec(`git ls-tree -r --name-only "${ref}"`);
  if (!out) return [];
  return out.split('\n').filter(Boolean);
}

export function gitResolveRef(ref: string): string | null {
  return exec(`git rev-parse --verify "${ref}"`);
}

export function gitShortRef(ref: string): string {
  return exec(`git rev-parse --short "${ref}"`) ?? ref;
}

export function isGitRepo(): boolean {
  return exec('git rev-parse --git-dir') !== null;
}
