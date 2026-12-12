import type { UiCodeBlockHighlighter, UiCodeBlockTokenKind } from '@ui/components/code-block';
import {
    splitCodeBlockLines,
    tokenizeCodeBlock,
    validateCodeBlockTokens,
} from '@ui/components/code-block/code-block.utils';

/**
 * Validate a dense text snapshot before splitting lines. The validator must supply finite string
 * input or return null so invalid values never enter the splitting loop.
 */
describe('Single-read snapshots of external Code Block token fields', () => {
    it('rejects nonstring text from a changing adapter getter', () => {
        let reads = 0;
        const candidate = {
            get text(): unknown {
                reads++;
                return reads === 1 ? '1' : 1;
            },
            kind: 'plain',
        };
        const tokens = validateCodeBlockTokens('1', [candidate]);
        expect(tokens === null || tokens.every((token) => typeof token.text === 'string')).toBe(
            true,
        );
        expect(reads).toBeLessThanOrEqual(1);
        if (tokens) {
            expect(tokens.map((token) => token.text).join('')).toBe('1');
            expect(
                splitCodeBlockLines('1', tokens)
                    .flatMap((line) => line.tokens)
                    .map((token) => token.text)
                    .join(''),
            ).toBe('1');
        }
    });

    it('validates a single kind snapshot and retains only allowed categories', () => {
        let reads = 0;
        const candidate = {
            text: 'text',
            get kind(): unknown {
                reads++;
                return reads <= 2 ? 'plain' : 'external-class';
            },
        };
        const tokens = validateCodeBlockTokens('text', [candidate]);
        expect(tokens === null || tokens.every((token) => token.kind === 'plain')).toBe(true);
        expect(reads).toBeLessThanOrEqual(1);
    });

    it.each(['text', 'kind'] as const)(
        'falls back to plain text when the %s getter throws',
        (property) => {
            const highlighter: UiCodeBlockHighlighter = () => [
                {
                    get text(): string {
                        if (property === 'text') throw new Error('Text getter failed');
                        return 'safe';
                    },
                    get kind(): UiCodeBlockTokenKind {
                        if (property === 'kind') throw new Error('Kind getter failed');
                        return 'keyword';
                    },
                },
            ];
            const tokens = tokenizeCodeBlock('safe', 'text', highlighter);
            expect(tokens).toEqual([{ text: 'safe', kind: 'plain' }]);
            expect(
                splitCodeBlockLines('safe', tokens)
                    .flatMap((line) => line.tokens)
                    .map((token) => token.text)
                    .join(''),
            ).toBe('safe');
        },
    );
});
