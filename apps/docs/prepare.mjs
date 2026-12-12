// @ts-check
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { COMPONENT_CATALOG } from '../app/src/app/component-catalog.generated.ts';

const output = new URL('../../dist/docs-data/', import.meta.url);
await mkdir(output, { recursive: true });

/**
 * В SSR справочник нужен до первого ответа. Собираем индекс только из файлов текущего
 * каталога, чтобы серверу не приходилось обращаться к собственному HTTP-адресу.
 * @returns {Promise<Record<string, string>>} Содержимое JSON по путям с хешами версии.
 */
async function collectReferences() {
    /** @type {Record<string, string>} */
    const references = {};
    for (const entry of COMPONENT_CATALOG) {
        const path = entry.referenceAsset;
        const text = await readFile(new URL('../app/public/' + path, import.meta.url), 'utf8');
        const value = JSON.parse(text);
        if (value.name !== entry.name || value.parts.length !== entry.parts) {
            throw new Error('Справочник не соответствует каталогу: ' + entry.name);
        }
        references['/' + path] = JSON.stringify(value);
    }
    return references;
}

await writeFile(new URL('references.json', output), JSON.stringify(await collectReferences()));
