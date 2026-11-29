import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";
import * as THREE from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { USDZExporter } from "three/examples/jsm/exporters/USDZExporter.js";

// Polyfill FileReader and minimal Canvas/PNG encoding so Three's GLTFExporter
// and USDZExporter run deterministically in pure Node.js without a browser.
if (typeof globalThis.ImageData === "undefined") {
  globalThis.ImageData = class NodeImageData {
    data: Uint8ClampedArray;
    width: number;
    height: number;
    constructor(data: Uint8ClampedArray, width: number, height: number) {
      this.data = data;
      this.width = width;
      this.height = height;
    }
  } as unknown as typeof ImageData;
}

if (typeof globalThis.FileReader === "undefined") {
  globalThis.FileReader = class NodeFileReader {
    result: ArrayBuffer | string | null = null;
    onloadend: (() => void) | null = null;
    onload: (() => void) | null = null;
    onerror: ((err: unknown) => void) | null = null;

    readAsArrayBuffer(blob: Blob) {
      blob
        .arrayBuffer()
        .then((buf) => {
          this.result = buf;
          this.onload?.();
          this.onloadend?.();
        })
        .catch((err) => {
          this.onerror?.(err);
          this.onloadend?.();
        });
    }

    readAsDataURL(blob: Blob) {
      blob
        .arrayBuffer()
        .then((buf) => {
          const base64 = Buffer.from(buf).toString("base64");
          this.result = `data:${blob.type || "application/octet-stream"};base64,${base64}`;
          this.onload?.();
          this.onloadend?.();
        })
        .catch((err) => {
          this.onerror?.(err);
          this.onloadend?.();
        });
    }
  } as unknown as typeof FileReader;
}

const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Uint8Array): Buffer {
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcInput = Buffer.concat([typeBuf, Buffer.from(data)]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, Buffer.from(data), crcBuf]);
}

function encodeRgbaToPng(
  rgba: Uint8Array,
  width: number,
  height: number,
  flipY: boolean
): Buffer {
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const srcY = flipY ? height - 1 - y : y;
    const rowOffset = y * (stride + 1);
    raw[rowOffset] = 0; // PNG filter type 0 (None)
    const srcStart = srcY * stride;
    Buffer.from(rgba.buffer, rgba.byteOffset + srcStart, stride).copy(
      raw,
      rowOffset + 1
    );
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(raw);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", compressed),
    pngChunk("IEND", new Uint8Array(0))
  ]);
}

class NodeCanvasShim {
  width = 256;
  height = 256;
  private rgba: Uint8Array = new Uint8Array(256 * 256 * 4);
  private flipY = false;

  getContext() {
    return {
      translate: (_x: number, y: number) => {
        if (y > 0) this.flipY = true;
      },
      scale: () => {},
      drawImage: (img: { data?: Uint8Array; width?: number; height?: number }) => {
        if (img?.data && img.width && img.height) {
          this.width = img.width;
          this.height = img.height;
          this.rgba = img.data;
        }
      },
      putImageData: (imageData: { data: Uint8Array; width: number; height: number }) => {
        this.width = imageData.width;
        this.height = imageData.height;
        this.rgba = imageData.data;
      },
      getImageData: () => ({
        data: this.rgba,
        width: this.width,
        height: this.height
      })
    };
  }

  toBlob(callback: (blob: Blob) => void) {
    const png = encodeRgbaToPng(this.rgba, this.width, this.height, this.flipY);
    callback(new Blob([Uint8Array.from(png)], { type: "image/png" }));
  }

  convertToBlob() {
    const png = encodeRgbaToPng(this.rgba, this.width, this.height, this.flipY);
    return Promise.resolve(new Blob([Uint8Array.from(png)], { type: "image/png" }));
  }
}

if (typeof globalThis.document === "undefined") {
  globalThis.document = {
    createElement: (tag: string) => {
      if (tag === "canvas") {
        return new NodeCanvasShim();
      }
      return {};
    }
  } as unknown as Document;
}

if (typeof globalThis.OffscreenCanvas === "undefined") {
  globalThis.OffscreenCanvas = NodeCanvasShim as unknown as typeof OffscreenCanvas;
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "public/assets/models");
await fs.mkdir(outDir, { recursive: true });

// Import after polyfills are active
const { buildCoffeeModel, disposeThreeObject } = await import(
  "../src/features/ar/models/procedural-coffee.ts"
);

const MODELS = ["cappuccino", "iced-latte", "butter-croissant"] as const;

const gltfExporter = new GLTFExporter();
const usdzExporter = new USDZExporter();

for (const id of MODELS) {
  const scene = new THREE.Scene();
  const model = buildCoffeeModel(id);
  scene.add(model);

  // Wrap DataTexture buffers in OffscreenCanvas instances so both GLTFExporter
  // and USDZExporter encode crisp embedded PNG textures in pure Node.js.
  model.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) {
        if ("map" in mat && mat.map instanceof THREE.DataTexture) {
          const img = mat.map.image as { data: Uint8Array; width: number; height: number };
          const canvas = new NodeCanvasShim();
          canvas.width = img.width;
          canvas.height = img.height;
          canvas.getContext().putImageData({
            data: img.data,
            width: img.width,
            height: img.height
          });
          const canvasTex = new THREE.CanvasTexture(
            canvas as unknown as HTMLCanvasElement
          );
          canvasTex.colorSpace = mat.map.colorSpace;
          canvasTex.wrapS = mat.map.wrapS;
          canvasTex.wrapT = mat.map.wrapT;
          canvasTex.flipY = mat.map.flipY;
          mat.map.dispose();
          mat.map = canvasTex;
          mat.needsUpdate = true;
        }
      }
    }
  });

  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());

  const glbBuffer = await new Promise<ArrayBuffer>((resolve, reject) => {
    gltfExporter.parse(
      scene,
      (result) => resolve(result as ArrayBuffer),
      reject,
      { binary: true }
    );
  });

  const glbPath = path.join(outDir, `${id}.glb`);
  await fs.writeFile(glbPath, Buffer.from(glbBuffer));

  const usdzBytes = await usdzExporter.parseAsync(scene);
  const usdzPath = path.join(outDir, `${id}.usdz`);
  await fs.writeFile(usdzPath, Buffer.from(usdzBytes));

  const glbKb = (glbBuffer.byteLength / 1024).toFixed(1);
  const usdzKb = (usdzBytes.byteLength / 1024).toFixed(1);

  console.log(
    `Generated ${id}: ${glbKb} KB (.glb), ${usdzKb} KB (.usdz) | bounds (m): ${size.x.toFixed(3)} × ${size.z.toFixed(3)} × ${size.y.toFixed(3)} | minY=${box.min.y.toFixed(4)}`
  );

  disposeThreeObject(model);
}
