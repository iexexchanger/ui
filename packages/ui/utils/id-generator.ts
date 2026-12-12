import { APP_ID, Injectable, inject } from '@angular/core';

/**
 * Generates fallback DOM IDs within an Angular application. Each server request gets fresh
 * counters so earlier requests cannot change ARIA relationships during hydration. Explicit IDs
 * win. APP_ID separates applications sharing a page, and the default ng ID keeps the existing
 * prefix.
 */
@Injectable({ providedIn: 'root' })
export class UiIdGenerator {
    private readonly appId = inject(APP_ID);
    private readonly counters = new Map<string, number>();

    getId(prefix: string): string {
        const namespace = this.appId === 'ng' ? prefix : `${prefix}${this.appId}`;
        const sequence = this.counters.get(namespace) ?? 0;
        this.counters.set(namespace, sequence + 1);
        return `${namespace}${sequence}`;
    }
}
