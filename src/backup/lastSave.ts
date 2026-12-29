import { lastExcel } from './manager';

export interface LastSave {
  at: string;
  entries: number;
}

export function readLastSave(): LastSave | null {
  try {
    const f = lastExcel();
    return f.exists ? (JSON.parse(f.textSync()) as LastSave) : null;
  } catch {
    return null;
  }
}

export async function writeLastSave(x: LastSave) {
  await lastExcel().write(JSON.stringify(x));
}
