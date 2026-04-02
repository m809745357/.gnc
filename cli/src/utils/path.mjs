// cli/src/utils/path.mjs
import { join } from 'path';

export function resolveConfigPath(name, configDir) {
  return join(configDir, 'configs', `${name}.json`);
}

export async function ensureDir(dir) {
  const { mkdir } = await import('fs/promises');
  await mkdir(dir, { recursive: true });
}
