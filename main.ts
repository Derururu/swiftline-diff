import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setFlagsFromString } from 'node:v8';
setFlagsFromString('--no-incremental-marking');
const { run } = await import('./solve.js');
const input = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const output = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const cases: { id: string, input: { old: string, new: string } }[] =
  JSON.parse(readFileSync(join(input, 'cases.json'), 'utf8'));
writeFileSync(join(output, 'answers.json'), JSON.stringify(cases.map(({ input }) => run(input))));
