import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { checkMessages } from './check-messages.mjs';

describe('Runtime translations', () => {
    it('rejects explicit empty translations even when the source is available', () => {
        const report = checkMessages([
            "text('ui.save', 'Сохранить', 'Save', '');",
            "text('ui.cancel', 'Отмена', '');",
            "uiLabel(this.title, 'ui.title', 'Title', '');",
            'const title = $localize`:@@ui.title:Название`;',
        ]);
        expect(report.errors).toEqual(
            expect.arrayContaining([
                'Empty translation for ui.save',
                'Empty translation for ui.cancel',
                'Empty translation for ui.title',
            ]),
        );
    });

    it('uses the literal source when the Russian fallback is omitted', () => {
        const report = checkMessages([
            "text('ui.open', 'Открыть {name}', 'Open {name}');",
            `this.translateUi("ui.exit", "Leave", "Leave", "Нажмите 'Выйти'");`,
            "store('ui.unrelated', 'one', 'two');",
            "store('ui.unrelated', 'one', 'two', 'three');",
        ]);
        expect(report.errors).toEqual([]);
        expect(report.messages).toEqual([
            { id: 'ui.exit', en: 'Leave', ru: "Нажмите 'Выйти'" },
            { id: 'ui.open', en: 'Open {name}', ru: 'Открыть {name}' },
        ]);
    });

    it('checks either attribute quote style without reporting translated or bound labels', () => {
        const report = checkMessages([
            "<button aria-label = 'Delete'></button>",
            "<button aria-label='Назад' i18n-aria-label='@@ui.back'></button>",
            "<button [attr.aria-label]='caption()'></button>",
            `<button uiLocalizedAria='Далее' i18n-uiLocalizedAria='@@ui.next'
                [uiAriaMessage]='["ui.next", "Next"]'></button>`,
        ]);
        expect(report.errors).toEqual(['Untranslated aria-label Delete']);
        expect(report.messages).toEqual([{ id: 'ui.next', en: 'Next', ru: 'Далее' }]);
    });

    it('includes all unsaved changes actions in the public translation inventory', () => {
        const source = readFileSync('packages/ui/core/behavior/leave-prompt.ts', 'utf8');
        const report = checkMessages([source]);
        expect(report.errors).toEqual([]);
        expect(report.messages.map((message) => message.id)).toEqual([
            'ui.changes.cancel',
            'ui.changes.discard',
            'ui.changes.save',
            'ui.changes.title',
        ]);
    });

    it('flags orphan IDs, inconsistent dictionaries, missing placeholders and unnamed system text', () => {
        const report = checkMessages([
            'const label=$localize`:@@ui.missing:Имя`;',
            "text('ui.a','Title','Title {name}','Заголовок');",
            "text('ui.a','Label','Label','Метка');",
            '<button aria-label="Delete"></button>',
        ]);
        expect(report.errors).toEqual(
            expect.arrayContaining([
                expect.stringContaining('ui.missing'),
                expect.stringContaining('Conflicting'),
                expect.stringContaining('Placeholder'),
                expect.stringContaining('aria-label'),
            ]),
        );
    });
    it('shares IDs with identical messages and checks angular input aliases', () => {
        const report = checkMessages([
            'const value=$localize`:@@ui.name:Имя`;',
            "uiLabel(this.title,'ui.name','Name')",
            "uiLabel(this.title,'ui.name','Name')",
            '<button uiLocalizedAria="Назад" i18n-uiLocalizedAria="@@ui.back" [uiAriaMessage]="[\'ui.back\', \'Back\']"></button>',
        ]);
        expect(report.errors).toEqual([]);
        expect(report.messages).toHaveLength(2);
    });
});
