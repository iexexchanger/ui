import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';

import {
    getThemeInitScript,
    readCookieValue,
    readThemeModeFromCookie,
} from './theme.utils';

describe('theme utils', () => {
    it.each([
        ['', 'dark', 'dark'],
        ['theme=light', 'dark', 'light'],
        ['theme=obsolete', 'dark', 'dark'],
        ['', 'obsolete', 'light'],
    ])('selects the initial theme for cookie “%s” and SSR mode “%s”', (cookie, serverMode, expected) => {
        const documentElement = document.createElement('html');
        documentElement.dataset['themeMode'] = serverMode;
        runInNewContext(getThemeInitScript({ defaultMode: 'light' }), {
            document: { cookie, documentElement },
            window: {},
        });

        expect(documentElement.dataset['themeMode']).toBe(expected);
        expect(documentElement.classList.contains('dark')).toBe(expected === 'dark');
    });

    it('ignores legacy schedule mode from old cookies', () => {
        expect(readThemeModeFromCookie('theme=schedule', 'theme', true)).toBeNull();
    });

    it('does not throw on malformed cookie encoding', () => {
        expect(readCookieValue('bad%ZZ=value; theme=dark', 'theme')).toBe('dark');
        expect(readCookieValue('theme=%ZZ', 'theme')).toBe('%ZZ');
        expect(readThemeModeFromCookie('theme=%ZZ', 'theme', true)).toBeNull();
    });
});
