import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { afterEach, expect, it } from 'vitest';

const report = {
    app: 'portal',
    revision: 'e5b7c923',
    conflicts: 0,
    deprecated: ['UiField.disabled'],
    bundleDelta: -420,
    failedChecks: [],
};

/** @type {string[]} */
const temporary = [];
afterEach(() => {
    for (const path of temporary.splice(0)) rmSync(path, { recursive: true, force: true });
});

/**
 * Runs the public command against opt-in reports in a clean directory. Its output cannot
 * depend on having access to the application or a source checkout in that directory.
 * @param {unknown[]} reports Files to pass to the CLI, including malformed inputs.
 * @param {string[]} [flags] Optional output selection.
 * @returns Process result including stderr and exit status.
 */
function dashboard(reports, flags = []) {
    const cwd = mkdtempSync(resolve(tmpdir(), 'iex-dashboard-'));
    temporary.push(cwd);
    const paths = reports.map((value, index) => {
        const path = resolve(cwd, index + '.json');
        writeFileSync(path, JSON.stringify(value));
        return path;
    });
    return spawnSync(
        process.execPath,
        [resolve('tools/upgrade-dashboard.mjs'), ...flags, ...paths],
        {
            encoding: 'utf8',
            cwd,
        },
    );
}

it('prioritizes failed checks, merge conflicts, deprecated APIs and bundle growth', () => {
    const rows = [
        { ...report, app: 'landing', deprecated: [], bundleDelta: 1400 },
        report,
        { ...report, app: 'account', conflicts: 8 },
        { ...report, app: 'admin', failedChecks: ['ssr', 'keyboard'] },
    ];
    const result = dashboard(rows, ['--json']);
    expect(result.stderr).toBe('');
    expect(result.status).toBe(0);
    expect(JSON.parse(result.stdout)).toEqual([...rows].reverse());
});

it('shows pinned revisions and change details in a readable local table', () => {
    const result = dashboard([report]);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('| portal | e5b7c923 | 0 | UiField.disabled | -420 |');
});

it('rejects duplicate application identifiers, free text, unknown fields and invalid counts', () => {
    for (const inputs of [
        [],
        [report, report],
        [{ ...report, app: 'private@example.com' }],
        [{ ...report, source: 'private source text' }],
        [{ ...report, conflicts: -1 }],
        [{ ...report, failedChecks: ['private stack trace'] }],
        [{ ...report, revision: 'unknown' }],
    ]) {
        const result = dashboard(inputs);
        expect(result.status).toBe(1);
        expect(result.stderr).toContain('Upgrade dashboard');
        expect(result.stderr).not.toContain('private');
        expect(result.stdout).toBe('');
    }
});
