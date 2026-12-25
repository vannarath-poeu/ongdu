import { mkdirSync, writeFileSync } from 'node:fs';
import { buildSnapshot, snapshotUrl } from './hand-snapshot.mjs';

mkdirSync(new URL('.', snapshotUrl), { recursive: true });
writeFileSync(snapshotUrl, buildSnapshot());
console.log('Updated tests/snapshots/three-card-hands.txt. Review the diff before committing it.');
