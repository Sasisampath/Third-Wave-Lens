import { createHash } from "node:crypto";
import { readFile, readdir, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = path.join(root, "node_modules/@8thwall/engine-binary/dist");
const target = path.join(root, "dist/client/vendor/8thwall");

const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");

let count = 0;

async function verifyVendorDir(directory = "") {
  for (const name of await readdir(path.join(source, directory))) {
    const relative = path.join(directory, name);
    const info = await stat(path.join(source, relative));
    if (info.isDirectory()) {
      await verifyVendorDir(relative);
      continue;
    }
    const [original, built] = await Promise.all([
      readFile(path.join(source, relative)),
      readFile(path.join(target, relative))
    ]);
    if (digest(original) !== digest(built)) {
      throw new Error(`Modified or missing AR runtime artifact: ${relative}`);
    }
    count += 1;
  }
}

await verifyVendorDir();

const requiredAssets = [
  "assets/ar/tabletop-reticle.svg",
  "assets/models/cappuccino.glb",
  "assets/models/iced-latte.glb",
  "assets/models/butter-croissant.glb",
  "assets/models/cappuccino.usdz",
  "assets/models/iced-latte.usdz",
  "assets/models/butter-croissant.usdz",
  "licenses/8thwall-engine-LICENSE.txt",
  "licenses/three-LICENSE.txt",
  "licenses/NOTICE.txt"
];

for (const asset of requiredAssets) {
  const info = await stat(path.join(root, "dist/client", asset));
  if (!info.isFile() || info.size === 0) {
    throw new Error(`Missing or empty spatial AR asset in dist/client/: ${asset}`);
  }
}

console.log(
  `Verified ${count} unmodified 8th Wall artifacts, 3 GLB + 3 USDZ models, reticle, and license files in dist/client/.`
);
