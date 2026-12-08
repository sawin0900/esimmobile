const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const apiDir = path.resolve(__dirname, "..");
const repositoryDir = path.resolve(apiDir, "..", "..");

function sameFile(left, right) {
  return (
    left.dev === right.dev &&
    left.ino !== 0 &&
    right.ino !== 0 &&
    left.ino === right.ino
  );
}

function runGenerate(overrides = {}) {
  const fileSystem = overrides.fileSystem || fs;
  const targetApiDir = overrides.apiDir || apiDir;
  const targetRepositoryDir = overrides.repositoryDir || repositoryDir;
  const lockPath = path.join(targetApiDir, ".tmp-prisma.lock");
  const sourceSchema = path.join(targetRepositoryDir, "prisma", "schema.prisma");
  const lockToken = crypto.randomUUID();

  let lockFd;
  let lockIdentity;
  let lockOwner;
  let ownsLock = false;
  let tempSchemaFd;
  let tempDir;
  let tempDirIdentity;
  let tempSchema;
  let tempSchemaIdentity;
  let createdTempDir = false;
  let generationError;
  const cleanupErrors = [];

  try {
    const prismaCli = overrides.prismaCli || require.resolve("prisma/build/index.js");

    try {
      lockFd = fileSystem.openSync(lockPath, "wx");
      ownsLock = true;
      lockIdentity = fileSystem.fstatSync(lockFd);
      lockOwner = {
        pid: process.pid,
        createdAt: new Date().toISOString(),
        token: lockToken,
      };
      fileSystem.writeFileSync(lockFd, JSON.stringify(lockOwner), "utf8");
    } catch (error) {
      if (error.code === "EEXIST") {
        throw new Error(
          `Prisma client generation is already locked at ${lockPath}. ` +
            "Do not remove the lock while generation is running; see the manual recovery procedure in README.md.",
          { cause: error },
        );
      }
      throw error;
    }

    tempDir = path.join(
      targetApiDir,
      `.tmp-prisma-${process.pid}-${lockToken}`,
    );
    fileSystem.mkdirSync(tempDir);
    createdTempDir = true;
    tempDirIdentity = fileSystem.lstatSync(tempDir);
    if (!tempDirIdentity.isDirectory() || tempDirIdentity.isSymbolicLink()) {
      throw new Error(`Temporary path is not a directory owned by this process: ${tempDir}.`);
    }

    tempSchema = path.join(tempDir, "schema.prisma");
    const schemaContents = fileSystem.readFileSync(sourceSchema);
    tempSchemaFd = fileSystem.openSync(tempSchema, "wx");
    tempSchemaIdentity = fileSystem.fstatSync(tempSchemaFd);
    fileSystem.writeFileSync(tempSchemaFd, schemaContents);
    fileSystem.closeSync(tempSchemaFd);
    tempSchemaFd = undefined;

    const invokePrisma =
      overrides.runPrisma ||
      ((command, args, options) => spawnSync(command, args, options));
    const result = invokePrisma(
      process.execPath,
      [prismaCli, "generate", "--schema", tempSchema],
      {
        cwd: targetApiDir,
        env: {
          ...process.env,
          DATABASE_URL: "postgresql://generate:generate@127.0.0.1:1/prisma_generate?schema=public",
          PRISMA_GENERATE_SKIP_AUTOINSTALL: "1",
          COREPACK_ENABLE_NETWORK: "0",
          CHECKPOINT_DISABLE: "1",
        },
        stdio: "inherit",
      },
    );

    if (result.error) throw result.error;
    if (result.status !== 0) {
      const status = result.signal
        ? `signal ${result.signal}`
        : `exit code ${result.status ?? "unknown"}`;
      throw new Error(`Prisma Generate failed with ${status}.`);
    }
  } catch (error) {
    generationError = error;
  } finally {
    if (tempSchemaFd !== undefined) {
      try {
        fileSystem.closeSync(tempSchemaFd);
      } catch (error) {
        cleanupErrors.push(
          new Error(`Could not close the owned temporary schema ${tempSchema}.`, {
            cause: error,
          }),
        );
      }
    }

    if (createdTempDir) {
      try {
        const directoryStat = fileSystem.lstatSync(tempDir);
        if (
          !tempDirIdentity ||
          !sameFile(directoryStat, tempDirIdentity) ||
          !directoryStat.isDirectory() ||
          directoryStat.isSymbolicLink()
        ) {
          throw new Error(`Temporary directory identity changed; refusing to remove ${tempDir}.`);
        }

        if (tempSchemaIdentity) {
          try {
            const schemaStat = fileSystem.lstatSync(tempSchema);
            if (
              !sameFile(schemaStat, tempSchemaIdentity) ||
              !schemaStat.isFile() ||
              schemaStat.isSymbolicLink()
            ) {
              throw new Error(`Temporary schema identity changed; refusing to remove ${tempSchema}.`);
            }
            fileSystem.unlinkSync(tempSchema);
          } catch (error) {
            if (error.code !== "ENOENT") throw error;
          }
        }

        fileSystem.rmdirSync(tempDir);
      } catch (error) {
        cleanupErrors.push(
          new Error(`Could not remove owned temporary directory ${tempDir}.`, {
            cause: error,
          }),
        );
      }
    }

    if (lockFd !== undefined) {
      try {
        fileSystem.closeSync(lockFd);
      } catch (error) {
        cleanupErrors.push(
          new Error(`Could not close the owned lock file ${lockPath}.`, {
            cause: error,
          }),
        );
      }
    }

    if (ownsLock) {
      try {
        const lockStat = fileSystem.lstatSync(lockPath);
        if (!lockIdentity || !sameFile(lockStat, lockIdentity)) {
          throw new Error(`Lock file identity changed; refusing to remove ${lockPath}.`);
        }
        const ownerOnDisk = JSON.parse(fileSystem.readFileSync(lockPath, "utf8"));
        if (
          !lockOwner ||
          ownerOnDisk.pid !== lockOwner.pid ||
          ownerOnDisk.token !== lockToken
        ) {
          throw new Error(`Lock owner changed; refusing to remove ${lockPath}.`);
        }
        fileSystem.unlinkSync(lockPath);
      } catch (error) {
        cleanupErrors.push(
          new Error(`Could not safely release the owned lock file ${lockPath}.`, {
            cause: error,
          }),
        );
      }
    }
  }

  if (generationError && cleanupErrors.length > 0) {
    throw new AggregateError(
      [generationError, ...cleanupErrors],
      `Prisma Generate failed (${generationError.message}) and cleanup also failed.`,
      { cause: generationError },
    );
  }
  if (generationError) throw generationError;
  if (cleanupErrors.length > 0) {
    throw new AggregateError(cleanupErrors, "Prisma Generate succeeded, but cleanup failed.");
  }
}

if (require.main === module) {
  try {
    runGenerate();
  } catch (error) {
    console.error(`Prisma client generation failed: ${error.message}`);
    if (error instanceof AggregateError) {
      for (const detail of error.errors) {
        console.error(`- ${detail.message}`);
      }
    }
    process.exitCode = 1;
  }
}

module.exports = { runGenerate };
