/**
 * Raw DTMO ASCII files for a BAH year (data/sources/dtmo/{year}/), read straight from
 * the source of record: the independent leg of accuracy checks (never lib output).
 * File names accept DTMO's two spellings (bahw26.txt, bahw_27.txt), like
 * scripts/bah-import.mjs.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(__dirname, '..', '..', '..');

/** ASCII column index after the MHA code: 0 = E-1 … 4 = E-5, 5 = E-6, 6 = E-7. */
export const DTMO_COL = { 'E-1': 0, 'E-5': 4, 'E-6': 5, 'E-7': 6 } as const;

export interface DtmoYear {
  year: string;
  zipToMha: Record<string, string>;
  /** MHA code → DTMO's name, as published (upper case). */
  names: Record<string, string>;
  /** MHA code → whole-dollar rates, one per column (index 0 = E-1). */
  w: Record<string, number[]>;
  wo: Record<string, number[]>;
}

export const dtmoDir = (year: string) => path.join(ROOT, 'data', 'sources', 'dtmo', year);
export const hasDtmoYear = (year: string) => existsSync(dtmoDir(year));

function file(year: string, stem: string): string {
  const yy = year.slice(2);
  const re = new RegExp(`^${stem}_?${yy}\\.txt$`, 'i');
  const hits = readdirSync(dtmoDir(year)).filter((f) => re.test(f));
  if (hits.length !== 1) throw new Error(`dtmoRaw: expected one ${stem}[_]${yy}.txt in ${dtmoDir(year)}, found ${hits.length}`);
  return path.join(dtmoDir(year), hits[0]);
}

const lines = (p: string) =>
  readFileSync(p, 'latin1')
    .split(/\r?\n/)
    .filter((l) => l.trim());

function rates(p: string): Record<string, number[]> {
  return Object.fromEntries(
    lines(p).map((l) => {
      const [mha, ...cols] = l.split(',');
      return [mha.trim(), cols.map((c) => Math.round(Number(c)))];
    }),
  );
}

export function readDtmoYear(year: string): DtmoYear {
  return {
    year,
    zipToMha: Object.fromEntries(lines(file(year, 'sorted_zipmha')).map((l) => l.trim().split(/\s+/) as [string, string])),
    names: Object.fromEntries(
      lines(file(year, 'mhanames'))
        .filter((l) => l.includes(';'))
        .map((l) => l.split(';').map((s) => s.trim()) as [string, string]),
    ),
    w: rates(file(year, 'bahw')),
    wo: rates(file(year, 'bahwo')),
  };
}
