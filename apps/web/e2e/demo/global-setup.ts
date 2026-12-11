// Global setup of the @demo end-to-end test.
// It starts the compose stack (deploy/compose.yaml) as the separate compose project "kinlore-e2e".
// It returns a teardown that stops the stack and removes its volumes.
// When KINLORE_E2E_STACK_RUNNING is "1" or "true", it does not start the stack and does not stop it.
//
// Fake LLM provider (FAKE_LLM.md):
// - Before the stack starts, the setup validates the fixture files. A broken fixture fails at once.
// - The setup gives the fixture folder to compose.e2e.yaml (KINLORE_E2E_FIXTURES_DIR).
// - The teardown reads the logs of the ai service. A call without exactly one matching fixture fails the run.
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

import { AMBIGUOUS_MATCH_MARKER, FIXTURES_DIR, loadLlmFixtures, NO_MATCH_MARKER } from "./fake-llm";
import {
  ADMIN_EMAIL_ENV,
  ADMIN_PASSWORD_ENV,
  COMPOSE_PROJECT,
  ENV_FILE_ENV,
  FIXTURES_DIR_ENV,
  STACK_RUNNING_ENV,
  stackIsRunning,
} from "./stack";

const repoRoot = resolve(import.meta.dirname, "../../../..");
const composeFile = join(repoRoot, "deploy", "compose.yaml");
const overrideFile = join(import.meta.dirname, "compose.e2e.yaml");

// Maximum time for the build and the health checks of all services.
const WAIT_TIMEOUT_SECONDS = 900;

function secret(): string {
  return randomBytes(24).toString("hex");
}

function fixturesDir(): string {
  return process.env[FIXTURES_DIR_ENV] ?? FIXTURES_DIR;
}

// Test-only values. The file is in a temporary folder and the teardown deletes it.
// The LLM settings are in compose.e2e.yaml, so that a stack that CI starts gets them too.
function writeEnvFile(dir: string): { file: string; adminEmail: string; adminPassword: string } {
  const adminEmail = "admin@kinlore.local";
  const adminPassword = secret();
  const values: Record<string, string> = {
    KINLORE_ENV: "test",
    KINLORE_DB_OWNER_PASSWORD: secret(),
    KINLORE_DB_APP_PASSWORD: secret(),
    KINLORE_DB_AI_PASSWORD: secret(),
    KINLORE_ADMIN_EMAIL: adminEmail,
    KINLORE_ADMIN_PASSWORD: adminPassword,
    KINLORE_SESSION_SECRET: randomBytes(32).toString("base64"),
    KINLORE_DEFAULT_WORKSPACE: "demo",
  };
  const file = join(dir, "compose.env");
  const body = Object.entries(values)
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");
  writeFileSync(file, `${body}\n`, { mode: 0o600 });
  return { file, adminEmail, adminPassword };
}

function compose(envFile: string, args: string[]): number {
  const result = spawnSync(
    "docker",
    [
      "compose",
      "--project-name",
      COMPOSE_PROJECT,
      "--file",
      composeFile,
      "--file",
      overrideFile,
      "--env-file",
      envFile,
      ...args,
    ],
    {
      cwd: repoRoot,
      stdio: "inherit",
      env: { ...process.env, [ENV_FILE_ENV]: envFile, [FIXTURES_DIR_ENV]: fixturesDir() },
    },
  );
  if (result.error) {
    throw new Error(`Cannot run "docker compose": ${result.error.message}`);
  }
  return result.status ?? 1;
}

function stopStack(envFile: string): void {
  compose(envFile, ["down", "--volumes", "--remove-orphans"]);
}

// Log lines of the fake LLM provider for calls without exactly one matching fixture.
// The chat route node retrieves on failure (fail safe). The judge quarantines on failure (fail closed).
// These fallbacks can hide a missing fixture. This check makes it visible.
// It uses "docker ps" and "docker logs", so it works without the env file of the stack.
function fakeLlmMatchErrors(): string[] {
  const ps = spawnSync(
    "docker",
    [
      "ps",
      "--all",
      "--quiet",
      "--filter",
      `label=com.docker.compose.project=${COMPOSE_PROJECT}`,
      "--filter",
      "label=com.docker.compose.service=ai",
    ],
    { encoding: "utf8" },
  );
  if (ps.error !== undefined || ps.status !== 0) {
    console.warn("[demo] Cannot list the containers. The fake LLM log check did not run.");
    return [];
  }
  const errors: string[] = [];
  for (const id of ps.stdout.split(/\s+/).filter(Boolean)) {
    const logs = spawnSync("docker", ["logs", id], {
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
    });
    const lines = `${logs.stdout}\n${logs.stderr}`.split(/\r?\n/);
    errors.push(
      ...lines.filter(
        (line) => line.includes(NO_MATCH_MARKER) || line.includes(AMBIGUOUS_MATCH_MARKER),
      ),
    );
  }
  return errors;
}

function checkFakeLlmLog(): void {
  const errors = fakeLlmMatchErrors();
  if (errors.length > 0) {
    throw new Error(
      `The fake LLM provider got ${String(errors.length)} call(s) without exactly one matching ` +
        `fixture. Add or correct a fixture in e2e/demo/fixtures (see FAKE_LLM.md):\n${errors.join("\n")}`,
    );
  }
}

export default function globalSetup(): () => void {
  // Fail before the slow stack start when a fixture file is broken.
  loadLlmFixtures(fixturesDir());
  process.env[FIXTURES_DIR_ENV] = fixturesDir();

  if (stackIsRunning()) {
    console.log(`[demo] ${STACK_RUNNING_ENV} is set. The test uses the running stack.`);
    return checkFakeLlmLog;
  }

  const dir = mkdtempSync(join(tmpdir(), "kinlore-e2e-"));
  const { file, adminEmail, adminPassword } = writeEnvFile(dir);
  process.env[ENV_FILE_ENV] = file;
  process.env[ADMIN_EMAIL_ENV] = adminEmail;
  process.env[ADMIN_PASSWORD_ENV] = adminPassword;

  const stop = (): void => {
    console.log(`[demo] Stopping the compose project "${COMPOSE_PROJECT}".`);
    stopStack(file);
    rmSync(dir, { recursive: true, force: true });
  };

  console.log(`[demo] Starting the compose project "${COMPOSE_PROJECT}". The first build is slow.`);
  const status = compose(file, [
    "up",
    "--detach",
    "--build",
    "--wait",
    "--wait-timeout",
    String(WAIT_TIMEOUT_SECONDS),
  ]);
  if (status !== 0) {
    compose(file, ["logs", "--no-color", "--tail", "50"]);
    stop();
    throw new Error(
      `"docker compose up" failed with exit code ${String(status)}. The compose stack did not start.`,
    );
  }
  // Read the logs before "down" removes the containers. Stop the stack also when the check fails.
  return () => {
    try {
      checkFakeLlmLog();
    } finally {
      stop();
    }
  };
}
