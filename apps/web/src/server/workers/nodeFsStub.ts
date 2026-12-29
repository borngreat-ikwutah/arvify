// Stub for node:fs in the Cloudflare Workers build. Workers has no
// filesystem. Libraries that probe for credential files at load time get
// "not found" answers and fall back to their other auth paths. Anything
// that truly reads a file throws, which surfaces as a route-level error
// instead of taking the whole Worker down at module load.

export function existsSync(): boolean {
  return false;
}

export function readFileSync(): never {
  throw new Error('node:fs is not available on Cloudflare Workers');
}

export function writeFileSync(): void {}

export function appendFileSync(): void {}

export function mkdirSync(): void {}

export function rmSync(): void {}

export function unlinkSync(): void {}

export function renameSync(): void {}

export function readdirSync(): string[] {
  return [];
}

export function statSync(): { isFile: () => boolean; isDirectory: () => boolean } {
  return { isFile: () => false, isDirectory: () => false };
}

export function createReadStream(): never {
  throw new Error('node:fs is not available on Cloudflare Workers');
}

export function createWriteStream(): never {
  throw new Error('node:fs is not available on Cloudflare Workers');
}

export const promises = {
  readFile: async (): Promise<never> => {
    throw new Error('node:fs is not available on Cloudflare Workers');
  },
  writeFile: async (): Promise<void> => {},
  stat: async (): Promise<never> => {
    throw new Error('node:fs is not available on Cloudflare Workers');
  },
  readdir: async (): Promise<string[]> => [],
  mkdir: async (): Promise<void> => {},
  rm: async (): Promise<void> => {}
};

export default {
  existsSync,
  readFileSync,
  writeFileSync,
  appendFileSync,
  mkdirSync,
  rmSync,
  unlinkSync,
  renameSync,
  readdirSync,
  statSync,
  createReadStream,
  createWriteStream,
  promises
};
