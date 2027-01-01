/**
 * A source fragment and its code-* class category. Highlighting preserves spaces and line
 * breaks and never converts source text to HTML.
 */
export interface CodeToken {
    readonly text: string;
    readonly kind:
        | 'plain'
        | 'argument'
        | 'tag'
        | 'attribute'
        | 'string'
        | 'keyword'
        | 'comment'
        | 'number'
        | 'type'
        | 'function';
}

/**
 * Each token creates a span. Limit the number of spans so large pastes keep their full text
 * without overwhelming the DOM.
 */
const MAX_TOKENS = 4096;

const KEYWORDS = new Set(
    `abstract as async await break case catch class const constructor continue declare default do
     else enum export extends false finally for from function get if implements import in instanceof
     interface keyof let new null of override private protected public readonly return satisfies
     set static super switch this throw true try type typeof undefined var while yield`.split(
        /\s+/,
    ),
);
const TYPES = new Set(
    'any bigint boolean never number object string symbol unknown void'.split(' '),
);

/**
 * Finds the end of a string in one pass over escape sequences. An unfinished string stays in a
 * single token while the user types.
 *
 * @param source Complete source text.
 * @param start Index of the opening quote.
 * @param multiline Whether the string allows unescaped line breaks.
 * @returns Index after the closing quote, or the end of the available text.
 */
function stringEnd(source: string, start: number, multiline: boolean): number {
    const quote = source[start];
    for (let index = start + 1; index < source.length; index++) {
        const char = source[index];
        if (char === quote) {
            return index + 1;
        }
        if (!multiline && (char === '\n' || char === '\r')) {
            return index;
        }
        if (char === '\\') {
            index++;
        }
    }
    return source.length;
}

/**
 * Classifies Angular decorators, types, and function calls without compiling user code or
 * loading TypeScript in the browser.
 *
 * @param source Source to scan for the next significant character.
 * @param word Matched word, number, or line comment.
 * @param end Index immediately after the match.
 * @returns Highlighting category, or plain text for an unstyled match.
 */
function codeKind(source: string, word: string, end: number): CodeToken['kind'] {
    if (word.startsWith('//')) {
        return 'comment';
    }
    if (/^\d/.test(word)) {
        return 'number';
    }
    if (word.startsWith('@') || KEYWORDS.has(word)) {
        return 'keyword';
    }
    if (/^[A-Z]/.test(word) || TYPES.has(word)) {
        return 'type';
    }
    while (end < source.length && /\s/.test(source[end])) {
        end++;
    }
    if (source[end] === '(') {
        return 'function';
    }
    if (source[end] === ':') {
        return 'attribute';
    }
    return 'plain';
}

/**
 * Keeps CLI arguments intact when wrapping a command. Multiline examples scroll by default
 * so line breaks and indentation stay visible in scripts.
 *
 * @param source A command or several lines of terminal input.
 * @param wrapCommands Split each command into arguments for responsive setup guides.
 * @returns Arguments with their original separators, or a single token.
 */
function commandTokens(source: string, wrapCommands: boolean): readonly CodeToken[] {
    if (!wrapCommands && /[\r\n]/.test(source.trim())) {
        return [{ text: source, kind: 'plain' }];
    }
    const tokens: CodeToken[] = [];
    for (const match of source.matchAll(/\S+|\s+/g)) {
        if (tokens.length === MAX_TOKENS - 1) {
            tokens.push({ kind: 'plain', text: source.slice(match.index) });
            break;
        }
        const [text] = match;
        tokens.push({ text, kind: text.trim() ? 'argument' : 'plain' });
    }
    return tokens;
}

/**
 * Tokenizes an Angular template or source file in one pass. Recognizes attributes only inside
 * tags and skips entire strings and comments, including any syntax they contain.
 *
 * @param source Text the user sees, edits, and copies.
 * @param language Example language, such as html, typescript, or terminal.
 * @param wrapCommands Allow terminal steps to wrap between arguments on narrow screens.
 * @returns Tokens in source order. Once the highlighting limit is reached, the remaining text
 *   becomes one plain token.
 */
export function highlight(
    source: string,
    language: string,
    wrapCommands: boolean = false,
): readonly CodeToken[] {
    if (language === 'terminal') {
        return commandTokens(source, wrapCommands);
    }

    // Keep lastIndex local to each invocation, including server requests.
    const markup =
        /<!--|<\/?[A-Za-z][\w:.-]*|@(?:if|else|for|empty|switch|case|default|defer|placeholder|loading|error|let)\b/g;
    const attributes = /\/?>|['"=]|[^\s"'<>/=]+/g;
    const script =
        /\/\/[^\r\n]*|\/\*|['"`]|@?[A-Za-z_$][\w$]*|\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?/g;
    let pattern = language === 'html' ? markup : script;
    let expectsValue = false;
    let position = 0;
    let plainStart = 0;
    const tokens: CodeToken[] = [];

    // A step can emit both a gap and a token. Reserve the last slot for the unhighlighted
    // remainder.
    while (position < source.length && tokens.length < MAX_TOKENS - 2) {
        pattern.lastIndex = position;
        const match = pattern.exec(source);
        if (!match) {
            break;
        }
        const [word] = match;
        position = pattern.lastIndex;
        let kind: CodeToken['kind'];

        if (word === '<!--' || word === '/*') {
            const close = word === '<!--' ? '-->' : '*/';
            const end = source.indexOf(close, position);
            position = end < 0 ? source.length : end + close.length;
            kind = 'comment';
        } else if (word === '"' || word === "'" || word === '`') {
            position = stringEnd(source, match.index, pattern === attributes || word === '`');
            expectsValue = false;
            kind = 'string';
        } else if (pattern === markup) {
            if (word.startsWith('@')) {
                kind = 'keyword';
            } else {
                pattern = attributes;
                kind = 'tag';
            }
        } else if (pattern === attributes) {
            if (word === '=') {
                expectsValue = true;
                continue;
            }
            if (word === '>' || word === '/>') {
                pattern = markup;
                kind = 'tag';
            } else {
                kind = expectsValue ? 'string' : 'attribute';
            }
            expectsValue = false;
        } else {
            kind = codeKind(source, word, position);
        }

        if (kind === 'plain') {
            continue;
        }
        if (match.index > plainStart) {
            tokens.push({ kind: 'plain', text: source.slice(plainStart, match.index) });
        }
        tokens.push({ kind, text: source.slice(match.index, position) });
        plainStart = position;
    }
    if (plainStart < source.length) {
        tokens.push({ kind: 'plain', text: source.slice(plainStart) });
    }
    return tokens;
}
