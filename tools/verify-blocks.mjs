// @ts-check
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
    copyFileSync,
    existsSync,
    mkdirSync,
    mkdtempSync,
    rmSync,
    symlinkSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, expect } from '@playwright/test';
import ts from 'typescript';
import { listBlocks } from '../packages/cli/dist/blocks.js';
import { readJsonFile } from '../packages/cli/dist/fs.js';
import { requireJsonObject, requireStringRecord } from '../packages/cli/dist/json.js';
import {
    assertDeclaredImports,
    captureRegistrySnapshot,
    consumerDependencies,
    createConsumerWorkspace,
} from './verify-consumers.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const blocks = listBlocks();

/**
 * Install every block through the consumer CLI. Use the same relative paths as the fixture,
 * and link only the packages the application declares after installation.
 * @param {string} directory An empty temporary directory outside the repository.
 * @returns {void}
 */
function build(directory) {
    const { registry } = captureRegistrySnapshot(join(root, 'registry/registry.json'));
    const packages = consumerDependencies(root, registry, 'styles');
    const { config } = createConsumerWorkspace(directory, 'single', packages);
    writeFileSync(
        join(directory, 'iex-ui.config.json'),
        JSON.stringify({ ...config, aliases: { ...config.aliases, components: 'templates' } }),
    );
    const cli = join(root, 'packages/cli/dist/index.js');
    const names = blocks.map((block) => block.name);
    for (const args of [['init'], ['blocks', 'add', ...names]]) {
        execFileSync(process.execPath, [cli, ...args, '--cwd', directory], { cwd: directory });
    }
    const manifest = requireJsonObject(readJsonFile(join(directory, 'package.json')), 'consumer');
    const dependencies = requireStringRecord(manifest['dependencies'], 'dependencies');
    const devDependencies = requireStringRecord(manifest['devDependencies'], 'devDependencies');
    assertDeclaredImports(
        directory,
        blocks.map((block) => block.source),
        { dependencies, devDependencies },
        ts,
    );
    for (const name of Object.keys({ ...dependencies, ...devDependencies })) {
        assert.match(name, /^(?:@[a-z\d-]+\/)?[a-z\d][a-z\d._-]*$/u);
        const target = join(directory, 'node_modules', name);
        mkdirSync(dirname(target), { recursive: true });
        symlinkSync(
            join(root, 'node_modules', name),
            target,
            process.platform === 'win32' ? 'junction' : 'dir',
        );
    }
    const fixture = 'tests/blocks/consumer.ts';
    mkdirSync(dirname(join(directory, fixture)), { recursive: true });
    copyFileSync(join(root, fixture), join(directory, fixture));
    writeFileSync(
        join(directory, 'src/main.ts'),
        `import { bootstrapApplication } from '@angular/platform-browser';
import { BlockConsumerComponent } from '../tests/blocks/consumer';
void bootstrapApplication(BlockConsumerComponent);
`,
    );
    execFileSync(
        process.execPath,
        [
            'node_modules/@angular/cli/bin/ng.js',
            'build',
            'consumer',
            '--configuration',
            'production',
            '--progress=false',
        ],
        {
            cwd: directory,
            env: { ...process.env, NG_CLI_ANALYTICS: 'false', NG_BUILD_MAX_WORKERS: '2' },
        },
    );
}

/**
 * Check that the drawer returns to the same filtered table and preserves keyboard focus.
 * @param {import('@playwright/test').Page} page Isolated application loaded from production assets.
 * @returns {Promise<void>}
 */
async function checkRecords(page) {
    const records = page.locator('iex-records-workspace');
    const search = records.locator('[data-slot="data-table-search"]');
    await search.fill('Ready');
    await expect(records.getByRole('button', { name: 'Paper' })).toHaveCount(0);
    const trigger = records.getByRole('button', { name: 'Report' });
    await trigger.press('Enter');
    await expect(page.getByRole('dialog')).toContainText('Review the report');
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();
    await expect(search).toHaveValue('Ready');
}

/**
 * Exercise the exact decimal input with an incomplete edit and the maximum default scale.
 * @param {import('@playwright/test').Page} page Isolated application with the amount form.
 * @returns {Promise<void>}
 */
async function checkAmount(page) {
    const form = page.locator('iex-amount-form');
    const editor = form.getByRole('textbox', { name: 'Amount' });
    const submit = form.getByRole('button', { name: 'Submit amount' });
    await editor.fill('001.');
    await form.getByRole('combobox').selectOption('kg');
    await expect(editor).toHaveValue('001.');
    await submit.click();
    await expect(page.locator('#amount')).toHaveText('');
    await editor.fill('001.123456789012345678');
    await submit.click();
    await expect(page.locator('#amount')).toHaveText('1.123456789012345678 kg');
}

/**
 * Check that closing the dialog or receiving fresh host data cancels the previous submission.
 * A late reply must leave the new name editable and preserve retries.
 * @param {import('@playwright/test').Page} page Isolated application with a fake save handler.
 * @returns {Promise<void>}
 */
async function checkSettings(page) {
    const account = page.getByRole('button', { name: 'Edit account' });
    const name = page.getByRole('textbox', { name: 'Display name' });
    await account.click();
    await name.fill('Discard me');
    await page.keyboard.press('Escape');
    const prompt = page.locator('[data-slot="unsaved-changes"]');
    await prompt.getByRole('button').first().click();
    await expect(name).toHaveValue('Discard me');
    await page.keyboard.press('Escape');
    await prompt.getByRole('button').last().click();
    await expect(account).toBeFocused();
    await account.click();
    await expect(name).toHaveValue('Robin');
    const save = page.getByRole('button', { name: 'Save changes' });
    await name.fill('Refresh');
    await save.click();
    await expect(name).toHaveValue('Updated by the host');
    await expect(name).toBeEditable();
    await name.fill('Deferred');
    await save.click();
    await expect(name).toHaveAttribute('readonly', '');
    await page.keyboard.press('Escape');
    await prompt.getByRole('button').last().click();
    await expect(account).toBeFocused();
    await account.click();
    await expect(name).toHaveValue('Updated by the host');
    await name.fill('Taken');
    await save.click();
    await expect(page.getByRole('dialog').getByRole('alert')).toContainText('Could not save');
    await name.fill('Taylor');
    await save.click();
    await expect(page.locator('#name')).toHaveText('Taylor');
    await page.keyboard.press('Escape');
    await expect(account).toBeFocused();
}

/**
 * Observe public outputs from the remaining workflows through a shared host result.
 * @param {import('@playwright/test').Page} page Isolated production application.
 * @returns {Promise<void>}
 */
async function checkOutputs(page) {
    const result = page.locator('#result');
    await page.getByLabel('Six-digit code').fill('012345');
    await page.getByRole('button', { name: 'Verify' }).click();
    await expect(result).toHaveText('012345');
    await page.getByLabel('Email address').fill('reader@example.org');
    await page.getByRole('combobox', { name: 'Role', exact: true }).selectOption('Reader');
    await page.getByRole('button', { name: 'Send invitation' }).click();
    await expect(result).toHaveText('Reader');
    const file = page.locator('iex-file-import input');
    await file.setInputFiles({ name: 'empty.csv', mimeType: 'text/csv', buffer: Buffer.alloc(0) });
    await expect(page.locator('iex-file-import [role="alert"]')).toBeVisible();
    await file.setInputFiles({
        name: 'report.csv',
        mimeType: 'text/csv',
        buffer: Buffer.from('a,b'),
    });
    await page.getByRole('button', { name: 'Import file' }).click();
    await expect(result).toHaveText('report.csv');
    await page.getByRole('switch', { name: 'Push' }).press('Space');
    await expect(result).toHaveText('Push');
    await page.getByRole('button', { name: 'Mute all' }).click();
    await expect(result).toHaveText('');
    await page.locator('iex-activity-feed').getByRole('button', { name: 'Retry' }).click();
    await expect(result).toHaveText('retry');
    await page.getByLabel('Start date').fill('2026-05-20');
    await page.getByLabel('End date').fill('2026-05-19');
    const apply = page.getByRole('button', { name: 'Apply dates' });
    await apply.click();
    await expect(result).toHaveText('retry');
    await page.getByLabel('End date').fill('2026-05-20');
    await apply.click();
    await expect(result).toHaveText('2026-05-20');
    await page.locator('iex-date-range-filter').getByRole('button', { name: 'Clear' }).click();
    await expect(result).toHaveText('cleared');
}

/**
 * Exercise the remaining six blocks through public inputs, outputs and native controls.
 * Reversing the tree's horizontal key in RTL also tests the consumer's document direction.
 *
 * @param {import('@playwright/test').Page} page Isolated page with CLI-installed blocks.
 * @returns {Promise<void>}
 */
async function checkContentBlocks(page) {
    const result = page.locator('#result');
    const search = page.getByRole('searchbox', { name: 'Search records' });
    await expect(search).toHaveValue('Initial filter');
    await search.fill('  Draft notes  ');
    await expect(page.locator('#requests')).toHaveText('0');
    await search.press('Enter');
    await expect(result).toHaveText('Draft notes');
    await expect(page.locator('#requests')).toHaveText('1');
    await page.getByRole('button', { name: 'Replace query' }).click();
    await expect(search).toHaveValue('Host filter');
    const clear = page.getByRole('button', { name: 'Clear search', exact: true });
    await clear.click();
    await expect(clear).toBeDisabled();
    await expect(search).toHaveValue('');
    await expect(page.locator('#requests')).toHaveText('2');
    await page.getByRole('button', { name: 'Remove filter', exact: true }).click();
    await expect(result).toHaveText('removed');

    const settings = page.locator('iex-settings-panel');
    const title = settings.getByRole('textbox');
    const save = settings.locator('button[type=submit]');
    await title.fill('');
    await save.click();
    await expect(result).toHaveText('removed');
    await title.fill('Planning');
    await save.click();
    await expect(result).toHaveText('Planning');
    await settings.locator('button[type=reset]').click();
    await expect(title).toHaveValue('Initial title');
    await expect(page.locator('iex-summary-card').getByText('0', { exact: true })).toBeVisible();

    const documents = page.locator('iex-documents-table');
    const checkbox = documents
        .getByRole('row')
        .filter({ hasText: 'Field notes' })
        .getByRole('checkbox');
    await checkbox.check();
    await expect(result).toHaveText('a');
    await expect(documents.locator('ui-badge')).toHaveText('1 / 1');
    await checkbox.uncheck();
    await expect(documents.locator('ui-badge')).toHaveText('0 / 1');

    const tree = page.locator('iex-tree-explorer').getByRole('tree');
    const collapse = page.getByRole('button', { name: 'Collapse tree' });
    await expect(collapse).toBeDisabled();
    const direction = await tree.evaluate((element) => getComputedStyle(element).direction);
    await tree.press(direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight');
    await expect(tree.getByRole('treeitem')).toHaveCount(2);
    await tree.press('ArrowDown');
    await tree.press('Enter');
    await expect(result).toHaveText('notes');
    await collapse.click();
    await expect(tree.getByRole('treeitem')).toHaveCount(1);
    await expect(collapse).toBeDisabled();
}

/**
 * Route only the generated local assets. Each viewport uses a new document to exercise startup
 * at the tested width and prevent shared state from hiding a missing initial value.
 * @param {string} directory Temporary installation root.
 * @returns {Promise<void>}
 */
async function verify(directory) {
    build(directory);
    const output = join(directory, 'dist/consumer/browser');
    const browser = await chromium.launch();
    try {
        for (const width of [1280, 320]) {
            const page = await browser.newPage({
                viewport: { width, height: 820 },
                reducedMotion: 'reduce',
            });
            page.setDefaultTimeout(5000);
            /** @type {string[]} */
            const errors = [];
            page.on('pageerror', (error) => errors.push(error.message));
            page.on('console', (message) => {
                if (message.type() === 'error' || message.type() === 'warning') {
                    errors.push(message.text());
                }
            });
            await page.route('**/*', async (route) => {
                const url = new URL(route.request().url());
                const path = join(output, basename(url.pathname) || 'index.html');
                if (url.origin !== 'http://localhost' || !existsSync(path)) {
                    await route.abort();
                    return;
                }
                await route.fulfill({ path });
            });
            await page.goto('http://localhost/');
            if (width === 320) {
                await page.evaluate(() => {
                    document.documentElement.dir = 'rtl';
                    document.documentElement.classList.add('dark');
                });
            }
            await expect(page).toHaveTitle('Isolated UI consumer');
            for (const block of blocks) {
                await expect(page.locator(block.selector)).toBeAttached();
            }
            await checkRecords(page);
            await checkAmount(page);
            await checkSettings(page);
            await checkOutputs(page);
            await checkContentBlocks(page);
            assert.deepEqual(errors, []);
            assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
            await page.close();
            console.log(`Verified ${blocks.length} blocks at ${width}px.`);
        }
    } finally {
        await browser.close();
    }
}

const directory = mkdtempSync(join(tmpdir(), 'iex-blocks-'));
try {
    await verify(directory);
} finally {
    rmSync(directory, { recursive: true, force: true });
}
