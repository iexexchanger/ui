import { CalendarDate } from '@internationalized/date';
import { parseNaturalDate } from '@ui/components/date-picker';
import type { UiDateParserContext } from '@ui/components/date-picker';

/**
 * Record the package entry points requested by the parser. Running the actual parser also checks
 * compatibility with the installed dictionary version.
 */
const loads = vi.hoisted((): string[] => []);

vi.mock('chrono-node', async (load) => {
    loads.push('all');
    return load<typeof import('chrono-node')>();
});
vi.mock('chrono-node/ru', async (load) => {
    loads.push('ru');
    return load<typeof import('chrono-node/ru')>();
});
vi.mock('chrono-node/en', async (load) => {
    loads.push('en');
    return load<typeof import('chrono-node/en')>();
});

/**
 * Create a context with a fixed reference day for independent requests.
 *
 * @param locale Application locale, which may lack its own dictionary.
 * @param signal Abort signal for the current parse.
 */
function parserContext(locale: string, signal = new AbortController().signal): UiDateParserContext {
    return { locale, timeZone: 'UTC', referenceDate: new CalendarDate(2026, 10, 2), signal };
}

it('loads only the text dictionary without requesting the package root or extra resources', async () => {
    const locale = parserContext('ru-RU');
    expect((await parseNaturalDate('2026-11-05', locale))?.toString()).toBe('2026-11-05');
    expect(loads).toEqual([]);

    const abort = new AbortController();
    abort.abort();
    expect(await parseNaturalDate('завтра', parserContext('ru-RU', abort.signal))).toBeNull();
    expect(loads).toEqual([]);

    expect((await parseNaturalDate('завтра', locale))?.toString()).toBe('2026-10-03');
    expect(loads).toEqual(['ru']);
    expect((await parseNaturalDate('tomorrow', parserContext('pl-PL')))?.toString()).toBe('2026-10-03');
    expect(loads).toEqual(['ru', 'en']);
});

it.each([
    ['de-DE', 'morgen'],
    ['es-ES', 'mañana'],
    ['fr-FR', 'demain'],
    ['ja-JP', '明日'],
])('recognizes dates in %s', async (locale, text) => {
    expect((await parseNaturalDate(text, parserContext(locale)))?.toString()).toBe('2026-10-03');
});

it('allows removing natural language code without removing the numeric parser', async () => {
    const { readFileSync, readdirSync } = await import('node:fs');
    const root = 'packages/ui/components/date-picker';
    const imports = readdirSync(root).filter(
        (name) =>
            name.endsWith('.ts') &&
            !name.endsWith('.spec.ts') &&
            readFileSync(root + '/' + name, 'utf8').includes('chrono-node'),
    );
    expect(imports).toEqual(['natural-date.ts']);
    expect(readFileSync(root + '/public-api.ts', 'utf8')).toContain(
        "export * from './natural-date';",
    );
});

it('honors an aborted request before the numeric fast path', async () => {
    const abort = new AbortController();
    abort.abort();
    expect(await parseNaturalDate('2026-04-05', parserContext('en', abort.signal))).toBeNull();
});
