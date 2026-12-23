import { designProfile, extendProfile, getTheme } from '@iexexchanger/iex-ui-schema';
import { describe, expect, it } from 'vitest';
import { DEFAULT_DESIGN } from '../create/create-design';
import { CREATE_CHOICES } from '../create/create-options';
import { createTheme } from '../create/create-theme';
import { TYPESET_CHOICES, TYPESET_DEFAULTS } from '../typeset/typeset-settings';
import { DesignSession } from './design-session';

describe('Typography handoff between editors', () => {
    it('accepts each selectable Create and Typeset value in a portable profile', () => {
        for (const [key, choices] of Object.entries(CREATE_CHOICES)) {
            for (const value of choices) {
                const settings = { ...DEFAULT_DESIGN, [key]: value };
                const profile = designProfile({
                    schemaVersion: 2,
                    ...createTheme(settings),
                    density: 'default',
                    motion: 'system',
                    editor: { create: settings },
                });
                expect(profile.editor.create?.[key]).toBe(value);
            }
        }
        for (const [key, choices] of Object.entries(TYPESET_CHOICES)) {
            for (const value of choices) {
                const session = new DesignSession();
                session.commitTypography({ ...TYPESET_DEFAULTS, [key]: value });
                expect(session.current?.editor.typeset?.[key]).toBe(value);
            }
        }
    });

    it('keeps the default Create colors when Typeset is the first editor opened', () => {
        const session = new DesignSession();
        session.commitTypography({ ...TYPESET_DEFAULTS, scale: '16' });
        expect(session.current?.light['--primary']).toBe(
            createTheme(DEFAULT_DESIGN).light['--primary'],
        );
        expect(session.current?.dark['--primary']).toBe(
            createTheme(DEFAULT_DESIGN).dark['--primary'],
        );
    });

    it('preserves unedited per-mode overrides when only text size changes', () => {
        const session = new DesignSession();
        session.current = extendProfile(designProfile(getTheme('teal')), {
            light: {
                '--font-mono': 'Consolas',
                '--font-heading': 'Georgia, serif',
                '--ui-text-leading': '1.8',
            },
            dark: { '--font-mono': 'Menlo', '--ui-text-measure': '70ch' },
        });
        session.commitTypography({ ...TYPESET_DEFAULTS, scale: '16' }, TYPESET_DEFAULTS);
        expect(session.current.light).toMatchObject({
            '--font-mono': 'Consolas',
            '--font-heading': 'Georgia, serif',
            '--ui-text-leading': '1.8',
            '--ui-text-size': '16px',
        });
        expect(session.current.dark).toMatchObject({
            '--font-mono': 'Menlo',
            '--ui-text-measure': '70ch',
        });
    });

    it('updates inherited headings with the body and preserves the selected document', () => {
        const session = new DesignSession();
        session.commitTypography(
            { ...TYPESET_DEFAULTS, body: 'georgia', item: 'article' },
            TYPESET_DEFAULTS,
        );
        expect(session.current?.light['--font-heading']).toContain('Georgia');
        expect(session.current?.editor.typeset?.['item']).toBe('article');
    });
});
