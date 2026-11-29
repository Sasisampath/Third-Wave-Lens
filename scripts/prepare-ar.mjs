import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = path.join(root, "node_modules/@8thwall/engine-binary");
const pkg = JSON.parse(await readFile(path.join(source, "package.json"), "utf8"));

if (pkg.version !== "1.0.0") {
  throw new Error(
    `Expected @8thwall/engine-binary@1.0.0, found ${pkg.version}. Review license and runtime compatibility before updating.`
  );
}

await mkdir(path.join(root, "public/vendor/8thwall"), { recursive: true });
await mkdir(path.join(root, "public/licenses"), { recursive: true });

await cp(path.join(source, "dist"), path.join(root, "public/vendor/8thwall"), {
  recursive: true
});
await cp(
  path.join(source, "LICENSE"),
  path.join(root, "public/licenses/8thwall-engine-LICENSE.txt")
);
await cp(
  path.join(root, "node_modules/three/LICENSE"),
  path.join(root, "public/licenses/three-LICENSE.txt")
);
await writeFile(
  path.join(root, "public/vendor/8thwall/version.json"),
  JSON.stringify({ package: pkg.name, version: pkg.version }, null, 2)
);

console.log(`Prepared unmodified ${pkg.name}@${pkg.version} runtime.`);
