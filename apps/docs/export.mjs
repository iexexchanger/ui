// @ts-check
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { COMPONENT_CATALOG } from '../app/src/app/component-catalog.generated.ts';
import {
    DEMO_SECTIONS,
    DESIGN_LINKS,
    DOC_GROUPS,
    DOC_LINKS,
} from '../app/src/app/demo/navigation.ts';
import { render } from './renderer.mjs';
import { generateImages } from './images.mjs';

const origin = 'https://ui.iexexchanger.com';
const output = fileURLToPath(new URL('../../dist/apps/docs/browser/', import.meta.url));
const pages = [
    '/',
    ...DOC_LINKS.map((link) => link.path),
    ...DESIGN_LINKS.map((link) => link.path),
    ...DEMO_SECTIONS.map((group) => '/' + group.path),
    ...COMPONENT_CATALOG.map((item) => '/components/' + item.name),
];

/**
 * Выполняет production-обработчик Angular без локального сервера. На диск попадают только
 * законченные страницы с метаданными и полным набором частей открытого компонента.
 * @param {string} path Путь к общедоступной странице из навигации.
 * @param {number} [parts] Количество ожидаемых описаний API.
 * @returns {Promise<string>} HTML страницы с данными гидратации.
 */
async function prerender(path, parts) {
    const response = await render(new Request(origin + path));
    const html = await response.text();
    if (response.status !== 200 || !html.includes('href="' + origin + path + '"')) {
        throw new Error('Invalid response or canonical address: ' + path);
    }
    if (parts && html.match(/class="doc-component-part"/g)?.length !== parts) {
        throw new Error('Incomplete API: ' + path);
    }
    await writeFile(join(output, path + '.html'), html);
    return html;
}

/**
 * Extract the readable guide from server-rendered HTML. Preserve executable examples
 * and make article links usable outside the original page.
 * @param {string} html Server-rendered guide with navigation and controls.
 * @param {string} path Guide route used to resolve local anchors and relative URLs.
 * @returns {string} Markdown suitable for the page export and the combined reference.
 */
function guideMarkdown(html, path) {
    const { window } = new JSDOM(html);
    try {
        for (const link of window.document.querySelectorAll('article a[href]')) {
            // Keep self-linked API headings and executable snippets readable as plain text.
            if (link.closest('h1, h2, h3, pre, code')) continue;
            const target = link.getAttribute('href');
            const label = link.textContent.trim();
            if (!target || !label) continue;
            const url = new URL(target, origin + path);
            if (url.protocol === 'https:') link.replaceWith('[' + label + '](' + url.href + ')');
        }
        const sections = window.document.querySelectorAll(
            'article h1, article h2, article h3, article p, article pre, article li',
        );
        const lines = [];
        for (const node of sections) {
            const value = node.textContent?.trim();
            if (!value || node.parentElement?.closest('li, pre')) continue;
            if (node.tagName === 'PRE') {
                lines.push('~~~\n' + value + '\n~~~');
                continue;
            }
            const prefix = { H1: '# ', H2: '## ', H3: '### ', LI: '- ' };
            lines.push((Reflect.get(prefix, node.tagName) ?? '') + value.replace(/\s+/g, ' '));
        }
        return lines.join('\n\n') + '\n';
    } finally {
        window.close();
    }
}

await mkdir(join(output, 'components'), { recursive: true });
await mkdir(join(output, 'docs'), { recursive: true });
const index = [
    '# iEX UI',
    '',
    '> Accessible Angular components with live examples, installation instructions and API references.',
    '',
    '- [Full reference](' + origin + '/llms-full.txt) — All exported guides and component APIs.',
    '- [Component catalog](' + origin + '/components.json) — Families, selectors and aliases.',
    '- [Static registry](' + origin + '/r/registry.json) — Available items and dependencies.',
    '- [Project skill](https://github.com/iexexchanger/ui/blob/2.x/skills/iex-ui/SKILL.md) — Instructions for coding assistants.',
];
const chapters = ['# iEX UI for Angular'];

for (const group of DOC_GROUPS) {
    index.push('', '## ' + group.title, '');
    for (const link of group.links) {
        // Interactive guides use their live route so URL filters and editor state remain usable.
        if (['/docs/changelog', '/docs/theme-builder', '/design-showcase'].includes(link.path)) {
            index.push('- [' + link.title + '](' + origin + link.path + ')');
            continue;
        }
        if (!link.path.startsWith('/docs/')) continue;
        const html = await prerender(link.path);
        const text = guideMarkdown(html, link.path);
        await writeFile(join(output, link.path + '.md'), text);
        const description = 'description' in link ? ' — ' + link.description : '';
        index.push('- [' + link.title + '](' + origin + link.path + '.md)' + description);
        chapters.push(text);
    }
}

index.push('', '## Components', '');
for (const group of DEMO_SECTIONS) {
    index.push('### ' + group.title, '');
    for (const item of COMPONENT_CATALOG.filter((entry) => entry.section === group.path)) {
        index.push(
            '- [' +
                item.title +
                '](' +
                origin +
                '/components/' +
                item.name +
                '.md) — ' +
                item.description,
        );
    }
    index.push('');
}
for (const item of COMPONENT_CATALOG) {
    const path = '/components/' + item.name;
    await prerender(path, item.parts);
    const file = new URL('../../docs' + path + '.md', import.meta.url);
    const text = (await readFile(file, 'utf8')).replaceAll(
        '](../../',
        '](https://github.com/iexexchanger/ui/blob/2.x/',
    );
    await writeFile(join(output, path + '.md'), text);
    chapters.push(text);
}

const sitemap = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...pages.map((path) => '  <url><loc>' + origin + path + '</loc></url>'),
    '</urlset>',
];
await writeFile(join(output, 'sitemap.xml'), sitemap.join('\n') + '\n');
await writeFile(
    join(output, 'robots.txt'),
    'User-agent: *\nAllow: /\nSitemap: ' + origin + '/sitemap.xml\n',
);
await writeFile(join(output, 'llms.txt'), index.join('\n') + '\n');
await writeFile(join(output, 'llms-full.txt'), chapters.join('\n\n'));
await writeFile(join(output, 'components.json'), JSON.stringify(COMPONENT_CATALOG));
await generateImages(output);

// Angular serves the registry's license files from the public root.
const notices = await readFile(new URL('../../THIRD_PARTY_NOTICES.md', import.meta.url), 'utf8');
await writeFile(
    join(output, 'THIRD_PARTY_NOTICES.md'),
    notices.replaceAll('](apps/app/public/', '](/'),
);
console.log('Verified public URLs:', pages.length, 'Component guides:', COMPONENT_CATALOG.length);
