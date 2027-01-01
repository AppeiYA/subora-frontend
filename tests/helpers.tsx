import { render } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { vi } from "vitest";
import { Providers } from "../src/app/Providers";
import { routes } from "../src/app/router";

/** Renders the real app routes in a memory router, wrapped in the real providers. */
export function renderApp(initialPath = "/") {
  const router = createMemoryRouter(routes, { initialEntries: [initialPath] });
  return render(
    <Providers>
      <RouterProvider router={router} />
    </Providers>,
  );
}

function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export function ok(data: unknown, status = 200): Response {
  return jsonResponse({ success: true, message: "ok", data }, status);
}

export function fail(
  status: number,
  message: string,
  extra: Record<string, unknown> = {},
): Response {
  return jsonResponse({ success: false, message, ...extra }, status);
}

/** Stubs global fetch with a URL-based handler and returns the mock. */
export function stubFetch(
  handler: (url: string, init?: RequestInit) => Response | Promise<Response>,
) {
  const mock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) =>
    handler(String(input), init),
  );
  vi.stubGlobal("fetch", mock);
  return mock;
}
