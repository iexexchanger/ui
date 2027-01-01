import { resolve } from 'node:path';
import { compile } from 'sass';

/**
 * A new Angular project warns at 4 kB per component. The production build adds
 * browser prefixes after Sass runs. Reserve 100 bytes for that step so a stylesheet
 * that only fits before prefixing cannot silently cross the warning threshold.
 */
it('leaves room for browser prefixes in the default Calendar style budget', () => {
    const source = resolve(
        import.meta.dirname,
        '../packages/ui/components/calendar/calendar.component.scss',
    );
    const { css } = compile(source, { style: 'compressed' });
    expect(Buffer.byteLength(css)).toBeLessThanOrEqual(3_900);
});
