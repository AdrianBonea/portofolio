import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const packages = [
  '@fontsource-variable/inter',
  '@fontsource-variable/jetbrains-mono',
  'canvas-confetti',
  'typewriter-effect',
];

export function GET() {
  const notices = packages.map(name => {
    const dir = join(process.cwd(), 'node_modules', name);
    const { version } = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
    return [name + ' ' + version, readFileSync(join(dir, 'LICENSE'), 'utf8')].join('\n\n');
  });
  return new Response(notices.join('\n\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
