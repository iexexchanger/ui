import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { assertFixtureBuild } from './fixture';

/**
 * The snapshot counts adapter calls and the length of each fragment. Frame duration cannot measure
 * how much work the adapter did.
 */
interface StreamingMeasurements {
    readonly calls: number;
    readonly characters: number;
}

/**
 * Opens the verification component and waits for the client render.
 *
 * @param page The isolated page for this browser test.
 */
async function openStreamingFixture(page: Page): Promise<void> {
    await page.goto('/code-block-streaming');
    await assertFixtureBuild(page);
    await expect(page.locator('#code-block-streaming-fixture')).toHaveAttribute(
        'data-hydrated',
        'ready',
    );
}

/**
 * Reads metrics through a separate button after the previous action completes. The snapshot
 * counter prevents stale reads from an earlier zoneless render.
 *
 * @param page A fixture page with an existing Code Block.
 * @returns Validated numeric counters from the external adapter.
 */
async function measureStreaming(page: Page): Promise<StreamingMeasurements> {
    const output = page.locator('#code-stream-measurements');
    const snapshot = Number(await output.getAttribute('data-snapshot'));
    await page.locator('#code-stream-measure').click();
    await expect(output).toHaveAttribute('data-snapshot', String(snapshot + 1));
    const calls = Number(await output.getAttribute('data-calls'));
    const characters = Number(await output.getAttribute('data-characters'));
    expect(Number.isSafeInteger(calls) && calls >= 0).toBe(true);
    expect(Number.isSafeInteger(characters) && characters >= 0).toBe(true);
    return { calls, characters };
}

test('Code Block bounds DOM size and adapter work for 5,000 lines and ten appends @performance', async ({
    page,
}, info) => {
    await openStreamingFixture(page);
    const plain = page.getByTestId('code-stream-plain').locator('code');
    const incremental = page.getByTestId('code-stream-incremental').locator('code');
    let source = Array.from({ length: 5000 }, (_, index) => `line ${index}`).join('\n');
    await expect.poll(() => plain.textContent()).toBe(source);
    const firstText = await plain.evaluateHandle((element) => element.firstChild);
    const firstLine = await incremental.locator('[data-line="1"]').elementHandle();
    if (!firstLine) throw new Error('The first completed Code Block line is missing.');

    try {
        const initial = await measureStreaming(page);
        expect(initial.characters).toBe(source.length);
        expect(initial.calls).toBeLessThanOrEqual(2);
        for (let index = 0; index < 10; index += 1) {
            source += `\nnext ${index}`;
            await page.locator('#code-stream-append').click();
            await expect.poll(() => plain.textContent()).toBe(source);
            await expect.poll(() => incremental.textContent()).toBe(source);
        }
        const measurements = await measureStreaming(page);
        const plainDOM = await plain.evaluate((element) => ({
            elements: element.querySelectorAll('*').length,
            textNodes: Array.from(element.childNodes).filter(
                (node) => node.nodeType === Node.TEXT_NODE,
            ).length,
        }));
        const incrementalElements = await incremental.locator('*').count();
        expect(plainDOM).toEqual({ elements: 0, textNodes: 1 });
        expect(
            await firstText.evaluate(
                (node) =>
                    node?.nodeType === Node.TEXT_NODE &&
                    node ===
                        document.querySelector('[data-testid="code-stream-plain"] code')
                            ?.firstChild,
            ),
        ).toBe(true);
        expect(
            await firstLine.evaluate(
                (line) =>
                    line.isConnected &&
                    line ===
                        document.querySelector(
                            '[data-testid="code-stream-incremental"] [data-line="1"]',
                        ),
            ),
        ).toBe(true);
        expect(measurements.characters - initial.characters).toBeLessThan(300);
        expect(measurements.calls - initial.calls).toBeLessThanOrEqual(20);
        expect(incrementalElements).toBeLessThanOrEqual(5010 * 2);
        const report = JSON.stringify(
            {
                recordedAt: new Date().toISOString(),
                browser: info.project.name,
                build: process.env['E2E_FIXTURE_BUILD'] ?? 'development',
                measurement: 'operation counts, not browser CPU time',
                initial,
                afterTenAppends: measurements,
                plainDOM,
                incrementalElements,
                sourceCharacters: source.length,
            },
            null,
            2,
        );
        const directory = resolve('dist/performance');
        await mkdir(directory, { recursive: true });
        await writeFile(
            resolve(directory, `${info.project.name}-code-block-streaming-operations.json`),
            report,
        );
        await info.attach('code-block-5000-streaming-operations', {
            body: report,
            contentType: 'application/json',
        });
    } finally {
        await firstText.dispose();
        await firstLine.dispose();
    }
});

test('Code Block preserves the full source through edits, language changes, fallback, and recovery', async ({
    page,
}) => {
    await openStreamingFixture(page);
    const plain = page.getByTestId('code-stream-plain').locator('code');
    const block = page.getByTestId('code-stream-incremental');
    const incremental = block.locator('code');
    let source = Array.from({ length: 5000 }, (_, index) => `line ${index}`).join('\n');
    const initial = await measureStreaming(page);
    await page.locator('#code-stream-edit').click();
    source = source.replace(/^line 0/, 'edited line 0');
    await expect.poll(() => incremental.textContent()).toBe(source);
    const edited = await measureStreaming(page);
    expect(edited.characters - initial.characters).toBe(source.length);
    await expect(block.locator('[data-line="1"] [data-token="keyword"]')).toHaveText(
        'edited line 0',
    );

    await page.locator('#code-stream-language').click();
    await expect(block.locator('[data-slot="code-block-language"]')).toHaveText('typescript');
    const changedLanguage = await measureStreaming(page);
    expect(changedLanguage.characters - edited.characters).toBe(source.length);
    await expect.poll(() => incremental.textContent()).toBe(source);

    await page.locator('#code-stream-failure').click();
    await expect(block.locator('[data-token="keyword"]')).toHaveCount(0);
    await expect.poll(() => incremental.textContent()).toBe(source);
    await page.locator('#code-stream-append').click();
    source += '\nnext 0';
    await expect.poll(() => incremental.textContent()).toBe(source);
    await expect.poll(() => plain.textContent()).toBe(source);
    await expect(block.locator('[data-token="keyword"]')).toHaveCount(0);

    await page.locator('#code-stream-failure').click();
    await expect(block.locator('[data-token="keyword"]')).toHaveCount(5001);
    await expect.poll(() => incremental.textContent()).toBe(source);
    await page.locator('#code-stream-append').click();
    source += '\nnext 1';
    await expect.poll(() => incremental.textContent()).toBe(source);
    await expect.poll(() => plain.textContent()).toBe(source);
});

test('Code Block uses the exact current text when toggling line numbers and copying', async ({
    page,
}) => {
    await page.addInitScript(() => {
        Object.defineProperty(document, 'execCommand', {
            configurable: true,
            /**
             * Observes the selected textarea used by Angular CDK Clipboard. Code Block and CDK run
             * their normal copy logic without changing the system clipboard.
             *
             * @param command The browser command issued by CDK Clipboard.
             * @returns Whether the selected text in the temporary textarea was copied.
             */
            value: (command: string): boolean => {
                const input = document.activeElement;
                if (command !== 'copy' || !(input instanceof HTMLTextAreaElement)) return false;
                document.documentElement.setAttribute(
                    'data-code-stream-copied',
                    input.value.slice(input.selectionStart, input.selectionEnd),
                );
                return true;
            },
        });
    });
    await openStreamingFixture(page);
    const plainBlock = page.getByTestId('code-stream-plain');
    const plain = plainBlock.locator('code');
    const incremental = page.getByTestId('code-stream-incremental');
    let source = Array.from({ length: 5000 }, (_, index) => `line ${index}`).join('\n');
    await page.locator('#code-stream-numbering').click();
    await expect(plainBlock.locator('[data-slot="code-block-line"]')).toHaveCount(5000);
    await expect.poll(() => plain.textContent()).toBe(source);
    const beforeAppend = await measureStreaming(page);
    await page.locator('#code-stream-append').click();
    source += '\nnext 0';
    await expect(plainBlock.locator('[data-slot="code-block-line"]')).toHaveCount(5001);
    await expect.poll(() => plain.textContent()).toBe(source);
    await page.locator('#code-stream-numbering').click();
    await expect(plain.locator('*')).toHaveCount(0);
    await expect.poll(() => plain.textContent()).toBe(source);
    const afterNumbering = await measureStreaming(page);
    expect(afterNumbering.characters - beforeAppend.characters).toBeLessThan(30);
    await incremental.getByRole('button', { name: 'Скопировать', exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('data-code-stream-copied', source);
    await expect(
        incremental.getByRole('button', { name: 'Скопировано', exact: true }),
    ).toBeVisible();
});
