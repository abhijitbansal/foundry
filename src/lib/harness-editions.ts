// harness-editions.ts — the dated facts the harness figures draw. /harness/
// draws CURRENT. An older edition is frozen with its page under
// /harness/<year-month>/ and must never be edited.

export type HookClass = 'hard' | 'once' | 'inject' | 'paused';

export interface LifecycleStation {
	x: number;
	name: string;
	sub: string;
	barrier?: 'hard' | 'once';
	/** Name, class, and a short note at the right edge. */
	chips: [string, HookClass, string?][];
}

export interface HarnessEdition {
	date: string;
	stations: LifecycleStation[];
	/** Counts under the ledger, from cubby's tracker on that date. */
	tracker: string;
}

export const DECEMBER_2026: HarnessEdition = {
	date: '2026-12-23',
	tracker: 'now 62 open · 173 archived',
	stations: [
		{
			x: 130,
			name: 'SessionStart',
			sub: 'once, at open',
			chips: [['session auto-namer', 'inject'], ['ultracode directive', 'inject'], ['repo session context', 'inject'], ['superpowers intro', 'inject']],
		},
		{
			x: 330,
			name: 'UserPromptSubmit',
			sub: 'each turn',
			chips: [['design nudge', 'paused', 'retired 12-23']],
		},
		{
			x: 545,
			name: 'PreToolUse',
			sub: 'the chokepoint',
			barrier: 'hard',
			chips: [
				['bash-guard', 'hard', 'deny'],
				['ui-input-guard', 'hard', 'deny'],
				['browser-run-guard', 'hard', '5 at most'],
				['blast-radius', 'hard', 'asks me'],
				['guard-test-scope', 'hard', 'deny'],
				['guard-generated', 'hard', 'deny'],
				['guard-push-gate', 'once', 'remind'],
				['cartoon rewrite', 'inject', 'less noise'],
			],
		},
		{
			x: 760,
			name: 'PostToolUse',
			sub: 'after each call',
			chips: [['format-file', 'inject'], ['shellcheck on edit', 'inject']],
		},
		{
			x: 950,
			name: 'Stop',
			sub: 'end of turn',
			barrier: 'once',
			chips: [['stop-log-guard', 'once', 'per tip'], ['/goal gate', 'hard', 'until met']],
		},
	],
};

export const CURRENT: HarnessEdition = {
	date: '2027-01-01',
	tracker: 'now 62 open · 34 fixed · 149 archived',
	stations: [
		DECEMBER_2026.stations[0],
		{
			x: 330,
			name: 'UserPromptSubmit',
			sub: 'each turn',
			chips: [['nothing added', 'paused', 'since 12-23']],
		},
		{
			x: 545,
			name: 'PreToolUse',
			sub: 'the chokepoint',
			barrier: 'hard',
			chips: [
				['bash-guard', 'hard', 'deny'],
				['ui-input-guard', 'hard', 'deny'],
				['browser-run-guard', 'hard', '25 at most'],
				['blast-radius', 'hard', 'asks me'],
				['guard-test-scope', 'hard', 'deny'],
				['guard-generated', 'hard', 'deny'],
				['guard-push-gate', 'once', 'remind'],
				['cartoon rewrite', 'inject', 'less noise'],
			],
		},
		{
			x: 760,
			name: 'PostToolUse',
			sub: 'after each call',
			chips: [['format-file', 'inject'], ['shellcheck on edit', 'inject']],
		},
		{
			x: 950,
			name: 'Stop',
			sub: 'end of turn',
			barrier: 'once',
			chips: [['stop-log-guard', 'once', 'per tip'], ['ask-with-tool', 'once', 'alerts me'], ['/goal gate', 'hard', 'until met']],
		},
	],
};
