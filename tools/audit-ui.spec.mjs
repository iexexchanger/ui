import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { expect, it } from 'vitest';

/**
 * Runs the standard audit in an isolated tree without unrelated reports.
 * @param {string} file Relative path to inspect.
 * @param {string} text Fixture contents.
 * @returns Exit code and diagnostics.
 */
function auditFixture(file, text) {
    const root = mkdtempSync(join(tmpdir(), 'iex-ui-audit-'));
    try {
        mkdirSync(join(root, 'packages/ui/components'), { recursive: true });
        mkdirSync(join(root, 'tools'));
        for (const name of ['audit-ui.mjs', 'source-files.mjs']) {
            copyFileSync(join('tools', name), join(root, 'tools', name));
        }
        mkdirSync(dirname(join(root, file)), { recursive: true });
        writeFileSync(join(root, file), text);
        return spawnSync(process.execPath, ['tools/audit-ui.mjs'], { cwd: root, encoding: 'utf8' });
    } finally {
        rmSync(root, { recursive: true, force: true });
    }
}

const reference = ['sha', 'dcn'].join('');

it('allows links to a library under comparison in an audit report', () => {
    const result = auditFixture('docs/audits/measurements.md', reference);
    expect(result.status, result.stderr).toBe(0);
});

it('preserves author attribution while checking tracking parameters in the license list', () => {
    const file = 'THIRD_PARTY_NOTICES.md';
    const attribution = auditFixture(file, reference);
    expect(attribution.status, attribution.stderr).toBe(0);
    const tracked = auditFixture(file, ['utm', 'source=demo'].join('_'));
    expect(tracked.status).toBe(1);
    expect(tracked.stderr).toContain('tracking artifact');
});

it.each(['docs/audits/example.ts', 'docs/components/component.md', 'packages/ui/part.ts'])(
    'enforces attribution rules in %s',
    (file) => {
        const result = auditFixture(file, reference);
        expect(result.status).toBe(1);
        expect(result.stderr).toContain('external attribution');
    },
);

it('rejects tracking parameters in reports', () => {
    const result = auditFixture('docs/audits/measurements.md', ['utm', 'source=demo'].join('_'));
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('tracking artifact');
});
