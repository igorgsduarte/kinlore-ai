import createClient from "openapi-fetch";

import type { paths } from "./schema";

/** Typed client for the Kinlore REST API. The session cookie authenticates the requests. */
export function createKinloreClient(baseUrl = "/") {
  return createClient<paths>({ baseUrl, credentials: "include" });
}

export type { paths };
