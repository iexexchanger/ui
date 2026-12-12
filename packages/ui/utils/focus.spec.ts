import { getUiTabStops } from '@ui/utils/focus';

/**
 * Supply only the layout information missing in jsdom. Keep native tabindex, editing, visibility,
 * and disabled behavior.
 */
function focusPanel(markup: string): HTMLElement {
    const panel = document.createElement('section');
    panel.innerHTML = markup;
    document.body.appendChild(panel);
    return panel;
}

/**
 * Lists element IDs in keyboard navigation order.
 * @param panel Panel whose own programmatic tab stop is excluded.
 */
function stopIds(panel: HTMLElement): readonly string[] {
    return getUiTabStops(panel).map((element) => element.id);
}

describe('getUiTabStops native editing hosts and tab order', () => {
    beforeEach(() => {
        vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue({
            length: 1,
            0: new DOMRect(0, 0, 100, 40),
            item: (index: number): DOMRect | null =>
                index === 0 ? new DOMRect(0, 0, 100, 40) : null,
            *[Symbol.iterator](): ArrayIterator<DOMRect> {
                yield new DOMRect(0, 0, 100, 40);
            },
        });
    });

    afterEach(() => {
        document.querySelectorAll('section').forEach((element) => element.remove());
        vi.restoreAllMocks();
    });

    it.each(['true', '', 'plaintext-only'])(
        'includes a contenteditable="%s" editing host without tabindex',
        (value) => {
            const panel = focusPanel(
                `<button id="before">До</button><div id="editor" contenteditable="${value}">Текст</div><button id="after">После</button>`,
            );
            expect(stopIds(panel)).toEqual(['before', 'editor', 'after']);
        },
    );

    it('skips nested editable nodes while preserving explicit tabindex values and new editing hosts', () => {
        const panel = focusPanel(`
            <div id="outer" contenteditable="true">
                <div id="nested" contenteditable="true">Вложенный текст</div>
                <div id="explicit" contenteditable="plaintext-only" tabindex="0">Явная остановка</div>
                <div contenteditable="false"><div id="separate" contenteditable>Отдельный редактор</div></div>
            </div>
            <div id="excluded" contenteditable="true" tabindex="-1">Только программный фокус</div>
            <div id="false" contenteditable="false">Не редактор</div>
        `);
        expect(stopIds(panel)).toEqual(['outer', 'explicit', 'separate']);
    });

    it('places positive tabindex values before native controls and editing hosts', () => {
        const panel = focusPanel(
            '<button id="two" tabindex="2">Два</button><div id="editor" contenteditable></div><button id="one" tabindex="1">Один</button><button id="zero">Ноль</button>',
        );
        expect(stopIds(panel)).toEqual(['one', 'two', 'editor', 'zero']);
    });

    it('includes the primary summary and available media controls in the panel’s tab order', () => {
        const panel = focusPanel(`
            <details open>
                <summary id="toggle">Сведения</summary><summary>Дополнение</summary>
            </details>
            <audio id="player" controls></audio>
            <video id="preview" controls></video>
            <video controls tabindex="-1"></video>
            <button id="after">Далее</button>
        `);
        // jsdom does not render media controls. In Chromium, both players report a native tabIndex
        // of zero when controls are visible.
        for (const media of panel.querySelectorAll('audio, video:not([tabindex])')) {
            Object.defineProperty(media, 'tabIndex', { value: 0 });
        }
        expect(stopIds(panel)).toEqual(['toggle', 'player', 'preview', 'after']);
    });

    it('skips collapsed nodes and includes an explicitly visible child of a visibility:hidden ancestor', () => {
        const panel = focusPanel(
            '<button id="collapsed" style="visibility:collapse">Скрыт</button><div style="visibility:hidden"><button id="restored" style="visibility:visible">Доступен</button></div><button id="after">После</button>',
        );
        expect(stopIds(panel)).toEqual(['restored', 'after']);
    });

    it('excludes hidden, inert, and disabled nodes and their descendants', () => {
        const panel = focusPanel(
            '<div hidden><div contenteditable id="hidden"></div></div><div inert><div contenteditable id="inert"></div></div><fieldset disabled><input id="disabled"></fieldset><div id="editor" contenteditable></div>',
        );
        expect(stopIds(panel)).toEqual(['editor']);
    });

    it('uses the selected enabled radio as the native group’s tab stop', () => {
        const panel = focusPanel(
            '<input id="first" type="radio" name="choice"><input id="selected" type="radio" name="choice" checked><button id="after">После</button>',
        );
        expect(stopIds(panel)).toEqual(['selected', 'after']);
    });

    it('uses the first available radio when the selection is missing or unavailable', () => {
        const panel = focusPanel(
            '<input id="first" type="radio" name="choice"><input id="second" type="radio" name="choice"><input type="radio" name="choice" checked hidden>',
        );
        expect(stopIds(panel)).toEqual(['first']);
    });

    it('keeps same-name radios with different form owners and unnamed radios separate', () => {
        const panel = focusPanel(
            '<form id="first-form"><input id="one" type="radio" name="choice" checked><input type="radio" name="choice"></form><form id="second-form"><input type="radio" name="choice"><input id="two" type="radio" name="choice" checked></form><input id="unnamed-one" type="radio"><input id="unnamed-two" type="radio">',
        );
        expect(stopIds(panel)).toEqual(['one', 'two', 'unnamed-one', 'unnamed-two']);
    });
});
