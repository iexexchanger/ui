import { twMerge } from 'tailwind-merge';
import { buttonVariants, nativeButtonClasses } from '@ui/components/button';
import { inputVariants, nativeInputClasses } from '@ui/components/input';

/**
 * Track calls to the full conflict resolver while preserving its behavior for custom overrides.
 */
const merges = vi.hoisted(() => vi.fn());
vi.mock('@ui/utils/cn', async (load) => {
    const actual = await load<typeof import('@ui/utils/cn')>();
    return {
        ...actual,
        /**
         * Measure work per factory call independently of elapsed time.
         */
        cn(...values: Parameters<typeof actual.cn>): string {
            merges();
            return actual.cn(...values);
        },
    };
});

const variants = ['default', 'outline', 'secondary', 'ghost', 'destructive', 'link'] as const;
const buttonSizes = ['default', 'xs', 'sm', 'lg', 'icon', 'icon-xs', 'icon-sm', 'icon-lg'] as const;
const inputSizes = ['xs', 'sm', 'default', 'md', 'lg', 'xl'] as const;

describe('Static native control variants', () => {
    it('skips conflict resolution for standard button sizes and palettes', () => {
        merges.mockClear();
        for (const variant of variants) {
            for (const size of buttonSizes) {
                for (const disabled of [true, false]) {
                    const classes = buttonVariants({ variant, size, disabled });
                    expect(classes).toBe(nativeButtonClasses({ variant, size, disabled }));
                    expect(classes).toBe(twMerge(classes));
                    expect(classes).toContain('focus-visible:ring-3');
                    expect(classes.split(' ').includes('opacity-50')).toBe(disabled);
                }
            }
        }
        expect(merges).not.toHaveBeenCalled();
    });

    it('skips conflict resolution for preset Input variants and inherited sizes', () => {
        merges.mockClear();
        for (const size of inputSizes) {
            for (const inheritSize of [true, false]) {
                const classes = inputVariants({ size, inheritSize });
                expect(classes).toBe(twMerge(classes));
                expect(classes).toBe(nativeInputClasses({ size, inheritSize }));
                expect(classes.includes('[--ui-input-padding-x:')).toBe(!inheritSize);
            }
        }
        expect(merges).not.toHaveBeenCalled();
    });

    it('applies overrides last and resolves conflicting utilities', () => {
        merges.mockClear();
        const overrides = 'rounded-none h-14 md:h-9 md:h-12 px-8 text-xl';
        for (const classes of [
            buttonVariants({ size: 'xs', className: overrides }),
            inputVariants({ size: 'sm', className: overrides }),
        ]) {
            expect(classes).toBe(twMerge(classes));
            expect(classes).toContain('rounded-none h-14 md:h-12 px-8 text-xl');
        }
        expect(merges).toHaveBeenCalledTimes(2);
    });
});
