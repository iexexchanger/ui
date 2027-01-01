// @ts-check
import { mkdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { COMPONENT_CATALOG } from '../app/src/app/component-catalog.generated.ts';

/**
 * Renders a social preview for the site and each component in Chromium. The font and
 * logo come from the checkout so no external image or font requests are needed.
 *
 * @param {string} output Browser directory of the Angular production build.
 * @returns {Promise<void>} Resolves after writing all previews and closing the browser.
 * @throws If a description would overlap the footer or an image cannot be written.
 */
export async function generateImages(output) {
    const images = join(output, 'og');
    await mkdir(images, { recursive: true });
    const font = await readFile(
        new URL('../app/src/assets/fonts/geist-latin.woff2', import.meta.url),
        'base64',
    );
    const logo = await readFile(join(output, 'brand/logo.svg'), 'base64');
    const browser = await chromium.launch();
    try {
        const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
        await page.setContent(`<style>
            @font-face {font-family: Geist; src:url(data:font/woff2;base64,${font})}
            body {font: 34px/1.4 Geist; margin: 0; color: #141414; padding: 68px 82px}
            h1 {margin: 93px 0 15px; font-size: 83px; letter-spacing: -.055em; line-height: 1.08}
            p {margin: 0; color: #525252; max-width: 1030px}
            footer {position: absolute; bottom: 50px; left: 82px; font-size: 26px; color: #707070}
        </style><img width="155" alt="iEX UI" src="data:image/svg+xml;base64,${logo}"/>
        <h1></h1><p></p><footer>ui.iexexchanger.com</footer>`);
        for (const item of [
            {
                name: 'index',
                title: 'Angular components',
                description:
                    'Explore accessible Angular components, live examples and source code.',
            },
            ...COMPONENT_CATALOG,
        ]) {
            await page.evaluate(
                async ({ title, description }) => {
                    const heading = document.querySelector('h1');
                    const lead = document.querySelector('p');
                    if (!heading || !lead) throw new Error('Missing social card content');
                    heading.textContent = title;
                    lead.textContent = description;
                    await document.fonts.ready;
                    if (lead.getBoundingClientRect().bottom > 535) {
                        throw new Error('Social card overflow: ' + title);
                    }
                },
                { title: item.title, description: item.description },
            );
            await page.screenshot({ path: join(images, item.name + '.png') });
        }
    } finally {
        await browser.close();
    }
}
