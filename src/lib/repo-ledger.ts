// repo-ledger.ts — per-repo totals from data/stats.json, biggest first.
// These are floors, not totals (AGENTS.md → Telemetry data): say "at least".
import statsJson from '../../data/stats.json';

export interface LedgerEntry {
	repo: string;
	sessions: number;
	lines: number;
	tokens: number;
}

interface StatsRepoRow { repo: string; sessions: number; lines_added: number; out_tokens: number }

export function toLedger(rows: StatsRepoRow[]): LedgerEntry[] {
	return rows
		.map((r) => ({ repo: r.repo, sessions: r.sessions, lines: r.lines_added, tokens: r.out_tokens }))
		.sort((a, b) => b.lines - a.lines);
}

export const loadLedger = (): LedgerEntry[] => toLedger(statsJson.repos as unknown as StatsRepoRow[]);
