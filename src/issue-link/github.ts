// Copyright 2026 Always August, LLC.

// GitHub REST client for the issue-link command. The base URL is fixed so a
// token can only be sent to api.github.com.

import { LinkError, type Request as GitHubRequest } from "./issue-field.ts";

/** The only origin that receives GitHub credentials. */
const API_BASE = "https://api.github.com";
/** Matches one `{name}` parameter in a route path template. */
const PATH_PARAMETER = /\{([^}]+)\}/g;

/**
 * Build the request function used by IssueField.
 *
 * The token function runs once for the returned request function, and its
 * result is reused for each call. A token error therefore stops the first
 * call before fetch runs. The optional send argument replaces fetch in tests.
 */
export function githubRequest(
  token: () => Promise<string>,
  send: typeof fetch = fetch,
): GitHubRequest {
  let authentication: Promise<string> | undefined;

  return async (route, params) => {
    const separator = route.indexOf(" ");
    if (separator < 1) {
      throw new LinkError(`invalid GitHub route "${route}"`);
    }
    const method = route.slice(0, separator);
    const template = route.slice(separator + 1);
    const pathParameters = new Set<string>();

    // Only path values are interpolated. Reject values that URL resolution
    // would treat as empty or as a relative path segment.
    const path = template.replace(PATH_PARAMETER, (_match, name: string) => {
      pathParameters.add(name);
      const value = params[name];
      const text = String(value);
      if (value === undefined || value === null || text === "" || text === "." || text === "..") {
        throw new LinkError(`invalid value for {${name}} in GitHub route "${route}"`);
      }
      return encodeURIComponent(text);
    });

    const queryOrBody = Object.fromEntries(
      Object.entries(params).filter(([name]) => !pathParameters.has(name)),
    );
    const url = new URL(path, API_BASE);
    const headers = new Headers({
      Accept: "application/vnd.github+json",
      "User-Agent": "openspec-issue-link",
    });
    const init: RequestInit = { method, headers };

    if (method === "GET") {
      for (const [name, value] of Object.entries(queryOrBody)) {
        url.searchParams.append(name, String(value));
      }
    } else {
      headers.set("Content-Type", "application/json");
      init.body = JSON.stringify(queryOrBody);
    }

    authentication ??= token();
    headers.set("Authorization", `Bearer ${await authentication}`);

    const response = await send(url, init);
    const text = await response.text();
    let body: unknown = null;
    try {
      body = text === "" ? null : JSON.parse(text);
    } catch (error) {
      // A non-2xx response can be an HTML error page. Keep its HTTP status
      // and use the status text below instead of the JSON parse error.
      if (response.ok) throw error;
    }
    if (response.ok) {
      return { data: body };
    }

    const responseMessage =
      typeof body === "object" && body !== null && "message" in body
        ? String(body.message)
        : response.statusText;
    throw Object.assign(new Error(responseMessage), { status: response.status });
  };
}
