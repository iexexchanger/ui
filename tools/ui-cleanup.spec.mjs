import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'vitest';

/**
 * Runs resource cleanup checks on isolated sources independent of application file names.
 * @param {Record<string, string>} files Source contents keyed by paths relative to the UI
 *   directory.
 * @returns {Promise<import('node:child_process').SpawnSyncReturns<string>>} CLI exit code and
 *   diagnostics.
 */
async function auditCleanupFixture(files) {
    const fixtureRoot = await mkdtemp(join(tmpdir(), 'iex-ui-cleanup-'));
    try {
        const ui = join(fixtureRoot, 'packages/ui');
        await mkdir(join(ui, 'components'), { recursive: true });
        for (const [file, contents] of Object.entries(files)) {
            await writeFile(join(ui, file), contents);
        }

        await mkdir(join(fixtureRoot, 'tools'));
        for (const name of ['audit-ui.mjs', 'source-files.mjs', 'ui-render-listeners.mjs']) {
            await copyFile(join('tools', name), join(fixtureRoot, 'tools', name));
        }
        await symlink(
            join(process.cwd(), 'node_modules'),
            join(fixtureRoot, 'node_modules'),
            'junction',
        );
        return spawnSync(process.execPath, ['tools/audit-ui.mjs'], {
            cwd: fixtureRoot,
            encoding: 'utf8',
        });
    } finally {
        await rm(fixtureRoot, { recursive: true, force: true });
    }
}

const angularEvents = {
    'navigation.component.ts': `
        import {output, model} from '@angular/core';
        export class NavigationComponent {
            readonly selected = output<number>();
            readonly page = model<number>(1);
        }
    `,
    'navigation.spec.ts': `
        const fixture = TestBed.createComponent(NavigationComponent);
        fixture.componentInstance.selected.subscribe(onSelection);
        fixture.componentInstance.page.subscribe(onPage);
    `,
};

test('recognizes automatic cleanup of Angular output and model subscriptions on the component under test', async () => {
    const result = await auditCleanupFixture(angularEvents);
    assert.equal(result.status, 0, result.stderr);
});

test('flags an ordinary subscription without cleanup alongside an Angular output subscription', async () => {
    const result = await auditCleanupFixture({
        ...angularEvents,
        'navigation.spec.ts':
            angularEvents['navigation.spec.ts'] +
            'fixture.componentInstance.rows.subscribe(onRow);',
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /navigation\.spec\.ts: uses subscription/);
});

const abortableListeners = `
    afterRenderEffect((cleanup) => {
        const events = new view.AbortController();
        const options = {passive: true, signal: events.signal};
        view.addEventListener('resize', schedule, options);
        visual.addEventListener('scroll', schedule, options);
        cleanup(() => {
            events.abort();
        });
    });
`;

test('matches signal-based listener cleanup to the controller that was aborted', async () => {
    const result = await auditCleanupFixture({ 'viewport.ts': abortableListeners });
    assert.equal(result.status, 0, result.stderr);
});

test('flags mismatched abort controllers and listeners without a signal', async () => {
    for (const source of [
        abortableListeners.replace('events.abort()', 'other.abort()'),
        abortableListeners.replace('events.signal', 'other.signal'),
        abortableListeners.replace('schedule, options', 'schedule'),
        abortableListeners.replace('events.abort()', ''),
    ]) {
        const result = await auditCleanupFixture({ 'viewport.ts': source });
        assert.equal(result.status, 1);
        assert.match(result.stderr, /viewport\.ts: uses event listener/);
    }
});

test('rejects unrelated effects and strings containing abort as evidence of cleanup', async () => {
    for (const source of [
        abortableListeners.replace('events.abort();', 'void "events.abort()";'),
        abortableListeners.replace(
            'cleanup(() => {',
            '}); afterRenderEffect((cleanup) => { cleanup(() => {',
        ),
        abortableListeners + 'setInterval(refresh, 1000);',
    ]) {
        const result = await auditCleanupFixture({ 'viewport.ts': source });
        assert.equal(result.status, 1);
        assert.match(result.stderr, /viewport\.ts: uses (event listener|interval)/);
    }
});
