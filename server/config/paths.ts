import fs from "node:fs";
import path from "node:path";

/**
 * Resolves the repository/container root regardless of whether code runs from
 * TypeScript source (`server/`) or compiled output (`dist/server/`).
 */
export function resolveAppRoot(fromDir: string): string {
  let current = path.resolve(fromDir);
  for (let i = 0; i < 6; i += 1) {
    if (fs.existsSync(path.join(current, "package.json"))) {
      return current;
    }
    const parent = path.dirname(current);
    if (parent === current) {
      break;
    }
    current = parent;
  }
  return process.cwd();
}
