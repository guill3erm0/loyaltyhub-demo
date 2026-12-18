import { copyFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

// Next can emit a nested segment file on Windows. The browser requests the dotted name.
for (const route of ['panel', 'tarjeta']) {
  const segment = join('preview', 'out', route, `__next.${route}`);
  const target = segment + '.__PAGE__.txt';
  const nested = join(segment, '__PAGE__.txt');
  if (existsSync(nested) && !existsSync(target)) copyFileSync(nested, target);
}
