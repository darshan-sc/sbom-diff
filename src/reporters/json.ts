import { SBOMDiff } from '../types';

export function generateJSON(diff: SBOMDiff): string {
  return JSON.stringify(diff, null, 2);
}
