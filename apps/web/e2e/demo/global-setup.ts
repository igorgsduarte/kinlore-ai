// Global setup of the @demo end-to-end test.
// It starts the compose stack (deploy/compose.yaml) as the separate compose project "kinlore-e2e".
// It returns a teardown that stops the stack and removes its volumes.
// When KINLORE_E2E_STACK_RUNNING is "1" or "true", it does not start the stack and does not stop it.
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

import {
  ADMIN_EMAIL_ENV,
  ADMIN_PASSWORD_ENV,
  COMPOSE_PROJECT,
  ENV_FILE_ENV,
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

// Test-only values. The file is in a temporary folder and the teardown deletes it.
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
    { cwd: repoRoot, stdio: "inherit", env: { ...process.env, [ENV_FILE_ENV]: envFile } },
  );
  if (result.error) {
    throw new Error(`Cannot run "docker compose": ${result.error.message}`);
  }
  return result.status ?? 1;
}

function stopStack(envFile: string): void {
  compose(envFile, ["down", "--volumes", "--remove-orphans"]);
}

export default function globalSetup(): (() => void) | undefined {
  if (stackIsRunning()) {
    console.log(`[demo] ${STACK_RUNNING_ENV} is set. The test uses the running stack.`);
    return undefined;
  }

  const dir = mkdtempSync(join(tmpdir(), "kinlore-e2e-"));
  const { file, adminEmail, adminPassword } = writeEnvFile(dir);
  process.env[ENV_FILE_ENV] = file;
  process.env[ADMIN_EMAIL_ENV] = adminEmail;
  process.env[ADMIN_PASSWORD_ENV] = adminPassword;

  const teardown = (): void => {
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
    teardown();
    throw new Error(
      `"docker compose up" failed with exit code ${String(status)}. The compose stack did not start.`,
    );
  }
  return teardown;
}
