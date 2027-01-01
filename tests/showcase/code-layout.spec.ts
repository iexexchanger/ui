import { expect, test } from '@playwright/test';

for (const width of [320, 1280]) {
    /**
     * Checks visible CLI characters for overlap with the copy button. The command can wrap on
     * screen but must copy as one line.
     */
    test(`the full CLI command stays clear of the Copy button at ${width}px`, async ({
        page,
    }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.goto('/docs/cli');
        const command = page.locator('#workspace iex-code-block');
        const copy = command.getByRole('button', { name: 'Copy code' });
        const panel = command.locator('pre');
        await expect(copy).toBeVisible();
        await expect(panel).toContainText('pnpm exec iex-ui init');
        await panel.scrollIntoViewIfNeeded();

        const bounds = await panel.evaluate(
            /**
             * Uses text bounds to distinguish character overlap from empty padding. Intercepts
             * writes to the system clipboard.
             *
             * @param pre The initialization command area.
             * @returns Overlap and overflow within the command and across the page.
             */
            async (pre) => {
                await document.fonts.ready;
                const button = pre.closest('iex-code-block')?.querySelector('button');
                const code = pre.querySelector('code');
                if (!button || !code) throw new Error('Command or copy button not found.');

                const range = document.createRange();
                range.selectNodeContents(code);
                const copyBounds = button.getBoundingClientRect();
                let covered = false;
                for (const rect of range.getClientRects()) {
                    if (
                        rect.left < copyBounds.right &&
                        rect.right > copyBounds.left &&
                        rect.top < copyBounds.bottom &&
                        rect.bottom > copyBounds.top
                    ) {
                        covered = true;
                        break;
                    }
                }

                // The flags fit on a phone screen. When the command wraps, each prefix and option
                // name must stay on the same line.
                const lineHeight = Number.parseFloat(getComputedStyle(pre).lineHeight);
                const inlineFlags: string[] = [];
                const nodes = document.createTreeWalker(code, NodeFilter.SHOW_TEXT);
                for (let node = nodes.nextNode(); node; node = nodes.nextNode()) {
                    const text = node.textContent ?? '';
                    for (const match of text.matchAll(/--(?:cwd|template|project|dry-run)/g)) {
                        range.setStart(node, match.index);
                        range.setEnd(node, match.index + match[0].length);
                        if (range.getBoundingClientRect().height <= lineHeight) {
                            inlineFlags.push(match[0]);
                        }
                    }
                }

                const clipboard: Pick<Clipboard, 'writeText'> = {
                    /**
                     * Saves the original string for verification without writing to the system
                     * clipboard.
                     *
                     * @param value Text supplied by the copy button.
                     */
                    async writeText(value: string): Promise<void> {
                        pre.setAttribute('data-copied-command', value);
                    },
                };
                Object.defineProperty(navigator, 'clipboard', {
                    configurable: true,
                    value: clipboard,
                });
                return {
                    covered,
                    inlineFlags,
                    commandOverflow:
                        pre.scrollWidth > pre.clientWidth || pre.scrollHeight > pre.clientHeight,
                    pageOverflow: document.documentElement.scrollWidth > window.innerWidth,
                };
            },
        );

        expect(bounds).toEqual({
            covered: false,
            inlineFlags: ['--cwd', '--template', '--project', '--dry-run'],
            commandOverflow: false,
            pageOverflow: false,
        });
        const source = await panel.textContent();
        if (!source) throw new Error('The initialization command is empty.');
        expect(source).toMatch(
            /^pnpm exec iex-ui init --cwd \. --template angular-workspace --project web --dry-run$/,
        );
        await copy.click();
        await expect(panel).toHaveAttribute('data-copied-command', source);
        await expect(command.getByRole('button', { name: 'Copied' })).toBeVisible();
    });
}

for (const example of [
    { route: '/docs/cli', section: '#install', name: 'the command list' },
    { route: '/docs/theming', section: '#dark-mode', name: 'the TypeScript example' },
]) {
    /**
     * Command lists and code samples rely on line breaks. On narrow screens long lines must scroll
     * inside the example.
     */
    test(`${example.name} supports horizontal scrolling`, async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 900 });
        await page.goto(example.route);
        const panel = page.locator(example.section + ' iex-code-block pre');
        await expect(panel).toBeVisible();
        await panel.focus();
        await expect(panel).toBeFocused();
        const scrolled = await panel.evaluate(
            /**
             * Scrolls the example itself to rule out page scrolling.
             *
             * @param pre Container for the source text.
             * @returns Whether the horizontal scroll offset changed.
             */
            (pre) => {
                pre.scrollLeft = pre.scrollWidth;
                return pre.scrollLeft > 0;
            },
        );
        expect(scrolled).toBe(true);
    });
}

/**
 * Checks CLI character order in an RTL article. Without bidirectional isolation, option hyphens
 * can appear after the name.
 */
test('CLI options keep the prefix before the name in RTL', async ({ page }) => {
    await page.goto('/docs/cli');
    const section = page.locator('#workspace');
    await section.evaluate(
        /**
         * Sets the inherited direction on the common parent of the text and command.
         *
         * @param host The workspace setup section of the documentation.
         */
        (host) => host.setAttribute('dir', 'rtl'),
    );
    await expect(section).toHaveCSS('direction', 'rtl');
    await expect(section.locator('p').getByText('--project', { exact: true })).toHaveCSS(
        'direction',
        'ltr',
    );
    await expect(section.locator('pre')).toHaveCSS('direction', 'ltr');
});

/**
 * Only the checkout setup depends on repository scripts. A consumer can copy commands
 * from the guides without defining custom scripts in the application.
 */
test('installed project instructions use the bundled CLI', async ({ page }) => {
    for (const [path, selector] of [
        ['/docs/cli', '#discover, #install, #registry, #validate'],
        ['/docs/installation', '#add-components, #import-prefix, #adaptive-controls, #mobile-host'],
        ['/docs/ui-sdk', '#sdk-installation'],
    ]) {
        await page.goto(path);
        const commands = page.locator(selector).locator('pre');
        await expect(commands.first()).toBeVisible();
        const text = (await commands.allTextContents()).join('\n');
        expect(text).toContain('pnpm exec iex-ui');
        expect(text).not.toContain('pnpm run cli');
    }
});
