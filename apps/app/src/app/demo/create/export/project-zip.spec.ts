import { crc32 } from 'node:zlib';
import { describe, expect, it } from 'vitest';

import { projectZip } from './project-zip';

describe('Angular project ZIP archive', () => {
    it('preserves UTF-8 source and binary files with per-file CRCs and a central directory', () => {
        const files = {
            'src/тема.css': '/* Palette ✓ */',
            'fonts/font.woff2': Uint8Array.of(0, 255, 127, 100),
        };
        const zip = Buffer.from(projectZip('app', files));
        expect(zip.subarray(0, 4).toString('hex')).toBe('504b0304');
        const end = zip.length - 22;
        expect(zip.readUInt32LE(end)).toBe(0x06054b50);
        expect(zip.readUInt16LE(end + 10)).toBe(2);
        let directory = zip.readUInt32LE(end + 16);
        expect(directory + zip.readUInt32LE(end + 12)).toBe(end);
        for (const [path, content] of Object.entries(files)) {
            expect(zip.readUInt32LE(directory)).toBe(0x02014b50);
            const length = zip.readUInt16LE(directory + 28);
            const header = zip.readUInt32LE(directory + 42);
            const source = Buffer.from(content);
            expect(zip.subarray(directory + 46, directory + 46 + length).toString()).toBe(
                'app/' + path,
            );
            expect(zip.readUInt32LE(header)).toBe(0x04034b50);
            expect(zip.readUInt16LE(header + 6)).toBe(0x0800);
            expect(zip.readUInt16LE(header + 8)).toBe(0);
            expect(zip.readUInt32LE(header + 14)).toBe(crc32(source));
            expect(zip.readUInt32LE(directory + 16)).toBe(crc32(source));
            expect(zip.readUInt32LE(header + 18)).toBe(source.length);
            const start = header + 30 + length;
            expect(zip.subarray(start, start + source.length)).toEqual(source);
            directory += 46 + length;
        }
        expect(directory).toBe(end);
    });

    it('prevents extraction outside the project folder', () => {
        expect(() => projectZip('../app', { 'index.html': '' })).toThrow();
        expect(() => projectZip('app', { '../index.html': '' })).toThrow();
    });
});
