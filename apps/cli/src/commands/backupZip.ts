import { createWriteStream, lstatSync, mkdirSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { crc32 } from "node:zlib";
import { Writable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { openPromise } from "yauzl";
import { ZipFile } from "yazl";
import { CliError } from "../CliError.ts";

export function portablePart(part: string) {
  return (
    part.length > 0 &&
    part.toLowerCase() !== ".secret" &&
    !/[<>:"/\\|?*\p{Cc}]/u.test(part) &&
    !/[. ]$/.test(part) &&
    !/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(part)
  );
}

function portableNames() {
  const names = new Set<string>();

  return (name: string) => {
    const key = name.normalize("NFC").toLowerCase();
    if (names.has(key) || !name.split("/").every(portablePart))
      throw new CliError(`Non-portable or conflicting archive path: ${name}`);
    names.add(key);
  };
}

export async function writeZip(root: string, file: string) {
  const check = portableNames();
  const zip = new ZipFile();

  const output = createWriteStream(file, {
    flags: "wx",
    mode: 0o600,
    flush: true,
  });

  zip.on("error", (error: Error) => output.destroy(error));
  const done = pipeline(zip.outputStream, output);

  function add(name: string) {
    check(name);
    const path = join(root, name);
    const info = lstatSync(path);
    if (info.isDirectory()) {
      zip.addEmptyDirectory(name, { mode: 0o40700 });
      for (const child of readdirSync(path)) add(name + "/" + child);
    } else if (info.isFile()) zip.addFile(path, name, { compressionLevel: 3 });
    else throw new CliError("Unexpected staged file type.");
  }

  try {
    for (const entry of ["manifest.json", "data", "sessions"]) add(entry);
    zip.end();
  } catch (error) {
    output.destroy();
    await done.catch(() => {});
    throw error;
  }

  await done;
  // Verify the closed ZIP on the destination volume before publishing it.
  await readZip(undefined, file);
}

export async function readZip(root: string | undefined, file: string) {
  const check = portableNames();

  const zip = await openPromise(file, {
    strictFileNames: true,
    autoClose: false,
  });

  try {
    for await (const entry of zip.eachEntry()) {
      const folder = entry.fileName.endsWith("/");
      const name = entry.fileName.replace(/\/$/, "");
      check(name);
      const kind = (entry.externalFileAttributes >>> 16) & 0o170000;
      if (
        (kind && kind !== (folder ? 0o040000 : 0o100000)) ||
        !/^(manifest\.json|data|data\/state\.sqlite|data\/(chats|uploads)(\/.*)?|sessions(\/.*)?)$/.test(
          name,
        )
      )
        throw new CliError("Unsafe or unexpected archive entry.");
      const path = root ? join(root, name) : undefined;
      if (path)
        mkdirSync(folder ? path : dirname(path), {
          recursive: true,
          mode: 0o700,
        });
      if (folder) continue;
      const stream = await zip.openReadStreamPromise(entry);
      let checksum = 0;

      const target = path
        ? createWriteStream(path, {
            flags: "wx",
            mode: 0o600 | ((entry.externalFileAttributes >>> 16) & 0o100),
          })
        : new Writable({
            write(_chunk, _encoding, callback) {
              callback();
            },
          });

      await pipeline(
        stream,
        async function* (chunks) {
          for await (const chunk of chunks) {
            checksum = crc32(chunk, checksum);
            yield chunk;
          }
        },
        target,
      );

      if (checksum !== entry.crc32)
        throw new CliError("ZIP checksum mismatch.");
    }
  } finally {
    zip.close();
  }
}
