import {observeContentChanges} from './dom';

describe('observeContentChanges', () => {
    it('notifies about subtree content mutations and stops idempotently', async () => {
        const element = document.createElement('div');
        const callback = vi.fn();
        const stop = observeContentChanges(element, callback);

        element.appendChild(document.createTextNode('content'));
        await Promise.resolve();

        expect(callback).toHaveBeenCalledTimes(1);

        stop?.();
        stop?.();
        element.textContent = 'changed';
        await Promise.resolve();

        expect(callback).toHaveBeenCalledTimes(1);
    });
});
