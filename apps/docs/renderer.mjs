// @ts-check
const entry = new URL('../../dist/apps/docs/server/server.mjs', import.meta.url);

/**
 * Связывает инструменты с контрактом исходного обработчика. Angular создаёт модуль
 * при сборке, поэтому для проверки типов он не должен уже присутствовать на диске.
 * @type {Pick<typeof import('./src/server.ts'), 'render'>}
 */
export const { render } = await import(entry.href);
