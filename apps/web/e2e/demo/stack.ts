// Shared settings of the @demo end-to-end test (docs/PRD.md section 7).
// playwright.demo.config.ts and global-setup.ts use these values.

/** Set to "1" or "true" when the compose stack already runs (for example in CI). */
export const STACK_RUNNING_ENV = "KINLORE_E2E_STACK_RUNNING";

/** Optional. The URL of the web app in the compose stack. */
export const BASE_URL_ENV = "KINLORE_E2E_BASE_URL";

/** Set by global-setup.ts. The env file that the test stack uses. compose.e2e.yaml reads it. */
export const ENV_FILE_ENV = "KINLORE_E2E_ENV_FILE";

/** Set by global-setup.ts when it starts the stack. Otherwise, set them to the admin login of the stack. */
export const ADMIN_EMAIL_ENV = "KINLORE_E2E_ADMIN_EMAIL";
export const ADMIN_PASSWORD_ENV = "KINLORE_E2E_ADMIN_PASSWORD";

/**
 * Absolute host path of the fixture folder (fixtures/). compose.e2e.yaml mounts it into the ai service.
 * global-setup.ts sets it. Set it yourself when you start the stack without global-setup.ts.
 */
export const FIXTURES_DIR_ENV = "KINLORE_E2E_FIXTURES_DIR";

/** The compose project of the test stack. It is not the project of a development stack ("kinlore"). */
export const COMPOSE_PROJECT = "kinlore-e2e";

// deploy/compose.yaml publishes the ai service on 127.0.0.1:8000.
// In phase A of M-1 the stack (SL-32) serves the REST API and /mcp only.
// In phase B the ai service also serves the static web build (SL-27, docs/ARCHITECTURE.md section 6).
const DEFAULT_BASE_URL = "http://localhost:8000";

export function baseUrl(): string {
  return process.env[BASE_URL_ENV] ?? DEFAULT_BASE_URL;
}

export function stackIsRunning(): boolean {
  const value = process.env[STACK_RUNNING_ENV]?.trim().toLowerCase();
  return value === "1" || value === "true";
}
