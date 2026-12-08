const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { runGenerate } = require("../scripts/generate-prisma-client");

function createFixture(t) {
  const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), "prisma-generate-test-"));
  const apiDir = path.join(rootDir, "apps", "api");
  const schemaDir = path.join(rootDir, "prisma");
  fs.mkdirSync(apiDir, { recursive: true });
  fs.mkdirSync(schemaDir);
  fs.writeFileSync(
    path.join(schemaDir, "schema.prisma"),
    'generator client { provider = "prisma-client-js" }\n',
  );
  t.after(() => fs.rmSync(rootDir, { recursive: true, force: true }));

  return {
    apiDir,
    rootDir,
    lockPath: path.join(apiDir, ".tmp-prisma.lock"),
  };
}

function runOptions(fixture, extra = {}) {
  return {
    apiDir: fixture.apiDir,
    repositoryDir: fixture.rootDir,
    prismaCli: "fake-prisma-cli",
    ...extra,
  };
}

test("runs Prisma Generate using a copied schema and lock metadata", (t) => {
  const fixture = createFixture(t);
  let invocation;

  runGenerate(
    runOptions(fixture, {
      runPrisma(command, args, options) {
        invocation = { command, args, options };
        assert.match(fs.readFileSync(args[3], "utf8"), /generator client/);
        const owner = JSON.parse(fs.readFileSync(fixture.lockPath, "utf8"));
        assert.equal(owner.pid, process.pid);
        assert.ok(Number.isFinite(Date.parse(owner.createdAt)));
        assert.ok(owner.token);
        return { status: 0 };
      },
    }),
  );

  assert.equal(invocation.options.cwd, fixture.apiDir);
  assert.match(invocation.options.env.DATABASE_URL, /127\.0\.0\.1:1/);
  assert.equal(fs.existsSync(fixture.lockPath), false);
  assert.equal(fs.readdirSync(fixture.apiDir).length, 0);
});

test("allows only one of two parallel generation processes", async (t) => {
  const fixture = createFixture(t);
  const modulePath = require.resolve("../scripts/generate-prisma-client");
  const worker = `
    const { runGenerate } = require(${JSON.stringify(modulePath)});
    try {
      runGenerate({
        apiDir: process.env.TEST_API_DIR,
        repositoryDir: process.env.TEST_REPOSITORY_DIR,
        prismaCli: "fake-prisma-cli",
        runPrisma() {
          Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 450);
          return { status: 0 };
        },
      });
      process.stdout.write("generated");
    } catch (error) {
      process.stderr.write(error.message);
      process.exitCode = 1;
    }
  `;

  function launchWorker() {
    return new Promise((resolve, reject) => {
      const child = spawn(process.execPath, ["-e", worker], {
        cwd: fixture.apiDir,
        env: {
          ...process.env,
          TEST_API_DIR: fixture.apiDir,
          TEST_REPOSITORY_DIR: fixture.rootDir,
        },
        stdio: ["ignore", "pipe", "pipe"],
      });
      let stdout = "";
      let stderr = "";
      child.stdout.setEncoding("utf8").on("data", (chunk) => (stdout += chunk));
      child.stderr.setEncoding("utf8").on("data", (chunk) => (stderr += chunk));
      child.once("error", reject);
      child.once("close", (code) => resolve({ code, stdout, stderr }));
    });
  }

  const first = launchWorker();
  const second = launchWorker();
  const results = await Promise.all([first, second]);

  assert.equal(results.filter((result) => result.code === 0).length, 1);
  assert.equal(results.filter((result) => result.code === 1).length, 1);
  assert.match(results.find((result) => result.code === 1).stderr, /already locked/);
  assert.equal(fs.existsSync(fixture.lockPath), false);
  assert.equal(fs.readdirSync(fixture.apiDir).length, 0);
});

test("does not alter an existing lock", (t) => {
  const fixture = createFixture(t);
  const existingLock = '{"owner":"another process"}';
  fs.writeFileSync(fixture.lockPath, existingLock);

  assert.throws(
    () => runGenerate(runOptions(fixture, { runPrisma: () => assert.fail("must not run") })),
    /already locked/,
  );
  assert.equal(fs.readFileSync(fixture.lockPath, "utf8"), existingLock);
  assert.deepEqual(fs.readdirSync(fixture.apiDir), [".tmp-prisma.lock"]);
});

test("reports Prisma Generate failure and still cleans owned files", (t) => {
  const fixture = createFixture(t);
  let ownTempDir;

  assert.throws(
    () =>
      runGenerate(
        runOptions(fixture, {
          runPrisma(_command, args) {
            ownTempDir = path.dirname(args[3]);
            return { status: 17 };
          },
        }),
      ),
    /Prisma Generate failed with exit code 17/,
  );

  assert.equal(fs.existsSync(ownTempDir), false);
  assert.equal(fs.existsSync(fixture.lockPath), false);
});

test("cleans its own temporary directory without deleting a foreign one", (t) => {
  const fixture = createFixture(t);
  const foreignTempDir = path.join(fixture.apiDir, ".tmp-prisma-foreign");
  fs.mkdirSync(foreignTempDir);
  fs.writeFileSync(path.join(foreignTempDir, "keep.txt"), "keep");
  let ownTempDir;

  runGenerate(
    runOptions(fixture, {
      runPrisma(_command, args) {
        ownTempDir = path.dirname(args[3]);
        return { status: 0 };
      },
    }),
  );

  assert.equal(fs.existsSync(ownTempDir), false);
  assert.equal(fs.readFileSync(path.join(foreignTempDir, "keep.txt"), "utf8"), "keep");
  assert.deepEqual(fs.readdirSync(fixture.apiDir), [".tmp-prisma-foreign"]);
});

test("preserves the generation error if cleanup also fails", (t) => {
  const fixture = createFixture(t);
  const cleanupError = new Error("simulated temporary-directory cleanup failure");
  const fileSystem = {
    openSync: fs.openSync,
    fstatSync: fs.fstatSync,
    writeFileSync: fs.writeFileSync,
    mkdirSync: fs.mkdirSync,
    readFileSync: fs.readFileSync,
    rmdirSync(target) {
      if (path.basename(target).startsWith(".tmp-prisma-")) throw cleanupError;
      return fs.rmdirSync(target);
    },
    closeSync: fs.closeSync,
    lstatSync: fs.lstatSync,
    unlinkSync: fs.unlinkSync,
  };

  assert.throws(
    () =>
      runGenerate(
        runOptions(fixture, {
          fileSystem,
          runPrisma: () => ({ status: 23 }),
        }),
      ),
    (error) => {
      assert.ok(error instanceof AggregateError);
      assert.match(error.errors[0].message, /exit code 23/);
      assert.equal(error.cause, error.errors[0]);
      assert.equal(error.errors[1].cause, cleanupError);
      return true;
    },
  );

  assert.equal(fs.existsSync(fixture.lockPath), false);
});

test("does not recursively delete unknown files from its temporary directory", (t) => {
  const fixture = createFixture(t);
  let ownTempDir;

  assert.throws(
    () =>
      runGenerate(
        runOptions(fixture, {
          runPrisma(_command, args) {
            ownTempDir = path.dirname(args[3]);
            fs.writeFileSync(path.join(ownTempDir, "unknown.txt"), "preserve");
            return { status: 0 };
          },
        }),
      ),
    (error) => {
      assert.ok(error instanceof AggregateError);
      assert.match(error.errors[0].message, /Could not remove owned temporary directory/);
      return true;
    },
  );

  assert.equal(fs.readFileSync(path.join(ownTempDir, "unknown.txt"), "utf8"), "preserve");
  assert.equal(fs.existsSync(path.join(ownTempDir, "schema.prisma")), false);
  assert.equal(fs.existsSync(fixture.lockPath), false);
});
