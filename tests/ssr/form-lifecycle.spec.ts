import { expect, test } from '@playwright/test';

/**
 * After hydration, enter text and navigate between views in the same document. Chromium garbage
 * collection reveals whether Angular listeners or queued early events retain removed controls.
 */
test('forms edited after hydration release their DOM when navigating back', async ({
    page, context, browserName,
}) => {
    await page.goto('/ssr');
    const hydrated = page.locator('#ssr-fixture[data-hydrated="ready"]');
    await expect(hydrated).toBeVisible();
    const dialogInput = page.getByRole('textbox', { name: 'SSR dialog input' });
    await dialogInput.fill('Проверка формы');
    await expect(dialogInput).toHaveValue('Проверка формы');

    // The verification app has no links between these routes. Add a history entry so Back triggers
    // a real popstate within the same document.
    await page.evaluate(() => {
        history.pushState({}, '', '/regressions');
        window.dispatchEvent(new PopStateEvent('popstate', { state: history.state }));
    });
    const form = page.locator('#reset-form');
    const input = form.getByRole('textbox', { name: 'Сбрасываемый текст' });
    await input.fill('После перехода');
    await expect(page.locator('#text-model')).toHaveText('После перехода');
    const probe = await form.evaluateHandle((element) => {
        const text = element.querySelector<HTMLInputElement>('input[name="text"]');
        if (!text || text.form !== element) throw new Error('The field does not belong to the form under test.');
        return { document, form: new WeakRef(element), input: new WeakRef(text) };
    });
    const mounted = await form.elementHandle();
    if (!mounted) throw new Error('Form missing before navigation.');
    try {
        await page.goBack();
        await expect(hydrated).toBeVisible();
        await expect(form).toHaveCount(0);
        expect(await probe.evaluate((state) => state.document === document)).toBe(true);
        expect(await mounted.evaluate((element) => element.isConnected)).toBe(false);
    } finally {
        await mounted.dispose();
    }

    try {
        if (browserName === 'chromium') {
            const client = await context.newCDPSession(page);
            try {
                await expect.poll(async () => {
                    await client.send('HeapProfiler.collectGarbage');
                    return probe.evaluate((state) => !state.form.deref() && !state.input.deref());
                }).toBe(true);
            } finally {
                await client.detach();
            }
        }
    } finally {
        await probe.dispose();
    }
});
