/**
 * Angular compiles the library ahead of time into dist/test-ui. Only small test hosts need JIT.
 * Treat binding errors as test failures so unknown inputs cannot slip through.
 */
import '@angular/compiler';
import '@angular/localize/init';

import { getTestBed } from '@angular/core/testing';
import {
    BrowserTestingModule,
    platformBrowserTesting,
} from '@angular/platform-browser/testing';

// jsdom lacks scrolling support. Supply only the missing methods so events, focus, portals, and
// components keep their normal behavior.
for (const method of ['scrollTo', 'scrollIntoView'] as const) {
    if (typeof HTMLElement.prototype[method] !== 'function') {
        Object.defineProperty(HTMLElement.prototype, method, {
            configurable: true,
            writable: true,
            value: () => undefined,
        });
    }
}

getTestBed().initTestEnvironment(
    BrowserTestingModule,
    platformBrowserTesting(),
    {
        errorOnUnknownElements: true,
        errorOnUnknownProperties: true,
        teardown: {
            destroyAfterEach: true,
        },
    },
);
