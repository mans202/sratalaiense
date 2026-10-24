// Capture Prisma output privately: migration diagnostics can contain the DB hostname.
// Do not ignore arbitrary status failures; migrate deploy is the authoritative operation.
const { spawnSync } = require("node:child_process");
for (const args of [
  ["validate"],
  ["migrate", "deploy"],
  ["migrate", "status"],
]) {
  const result = spawnSync(
    process.execPath,
    ["node_modules/prisma/build/index.js", ...args],
    { env: process.env, encoding: "utf8" },
  );
  if (result.status !== 0) {
    console.error(
      "Prisma " +
        args.join(" ") +
        " failed. Inspect the protected database configuration and migration history; connection details suppressed.",
    );
    process.exit(1);
  }
  console.log("Prisma " + args.join(" ") + ": successful");
}
