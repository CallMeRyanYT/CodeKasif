import { copyFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';

await mkdir(resolve('dist/vendor'), { recursive: true });
// Capacitor's runtime lets the Android app reach native plugins such as the updater.
await copyFile(resolve('node_modules/@capacitor/core/dist/index.js'), resolve('dist/vendor/capacitor-core.js'));
console.log('Vendor files prepared.');
