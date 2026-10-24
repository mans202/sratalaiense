// Optional test-only extraction that never changes ownership or host permissions.
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, chmod } from "node:fs/promises";
import { createBrotliDecompress } from "node:zlib";
import { pipeline } from "node:stream/promises";
import { spawn } from "node:child_process";
const root = "/tmp/sra-v020-test-browser";
await mkdir(root, { recursive: true });
const source = "node_modules/@sparticuz/chromium/bin/";
await pipeline(
  createReadStream(source + "chromium.br"),
  createBrotliDecompress(),
  createWriteStream(root + "/chromium"),
);
await chmod(root + "/chromium", 0o755);
for (const file of ["fonts", "swiftshader"]) {
  const dir = root + "/" + file;
  await mkdir(dir, { recursive: true });
  await pipeline(
    createReadStream(source + file + ".tar.br"),
    createBrotliDecompress(),
    createWriteStream(root + "/" + file + ".tar"),
  );
  await new Promise((resolve, reject) => {
    const p = spawn(
      "tar",
      [
        "--no-same-owner",
        "--no-same-permissions",
        "-xf",
        root + "/" + file + ".tar",
        "-C",
        dir,
      ],
      { stdio: "ignore" },
    );
    p.on("exit", (code) =>
      code === 0
        ? resolve()
        : reject(new Error("Test browser resource extraction failed")),
    );
  });
}
console.log(root + "/chromium");
