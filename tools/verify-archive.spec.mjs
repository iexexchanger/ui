import { describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { archiveInputs, consumerSnapshot, recordVerification } from './verify-archive.mjs';

describe('installed archive verification', () => {
    it('rejects identical archive bytes under different filenames as an upgrade', () => {
        const root = mkdtempSync(join(tmpdir(), 'iex-archive-input-'));
        try {
            const candidate = join(root, 'candidate.tgz');
            const previous = join(root, 'previous.tgz');
            writeFileSync(candidate, 'candidate');
            writeFileSync(previous, 'candidate');
            expect(() => archiveInputs(candidate, previous)).toThrow(/different/i);
            writeFileSync(previous, 'previous');
            const inputs = archiveInputs(candidate, previous);
            expect(inputs.previousSha256).not.toEqual(inputs.sha256);
            expect(archiveInputs(candidate).previousSha256).toBeNull();
        } finally {
            rmSync(root, { recursive: true, force: true });
        }
    });

    it('detects writes outside the iEX lock and keeps the package manager cache out of comparisons', () => {
        const root = mkdtempSync(join(tmpdir(), 'iex-archive-consumer-'));
        try {
            mkdirSync(join(root, 'node_modules'));
            mkdirSync(join(root, '.iex-ui', 'bases'), { recursive: true });
            const before = consumerSnapshot(root);
            writeFileSync(join(root, 'node_modules', 'ignored'), 'dependency');
            expect(consumerSnapshot(root)).toEqual(before);
            writeFileSync(join(root, '.iex-ui', 'bases', 'new'), 'base');
            expect(consumerSnapshot(root)).not.toEqual(before);
            expect(consumerSnapshot(root, true)).toEqual(before);
            writeFileSync(join(root, 'package-lock.json'), 'changed');
            expect(consumerSnapshot(root, true)).not.toEqual(before);
        } finally {
            rmSync(root, { recursive: true, force: true });
        }
    });

    it('refuses to overwrite the previous verification result', () => {
        const root = mkdtempSync(join(tmpdir(), 'iex-archive-report-'));
        try {
            const path = join(root, 'evidence', 'version.json');
            recordVerification(path, { status: 'passed' });
            expect(() => recordVerification(path, { status: 'passed' })).toThrow(/exist/i);
        } finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
});
