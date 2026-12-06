import path from 'node:path';
import { fileURLToPath } from 'node:url';

// fileURLToPath thay cho import.meta.dirname: repo hứa Node >= 18, mà import.meta.dirname cần 20.11.
export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
