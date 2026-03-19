import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import { submitContact } from "../services/contact.server";

// POST /api/contact/submit — Public endpoint for storefront/external submissions
export const action = async ({ request }: ActionFunctionArgs) => {
  // Use public app proxy authentication or fall back to admin auth
  // For storefront submissions, you'd typically set up an App Proxy
  // pointing to this endpoint. For now, we authenticate via admin.
  const { session } = await authenticate.public.appProxy(request);

  if (!session) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (request.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  let body: Record<string, unknown>;
  const contentType = request.headers.get("content-type") || "";

  if (contentType.includes("application/json")) {
    body = await request.json();
  } else {
    const formData = await request.formData();
    body = Object.fromEntries(formData);
  }

  const result = await submitContact(session.shop, body);

  if (!result.success) {
    return Response.json({ errors: result.errors }, { status: 400 });
  }

  return Response.json({ submission: result.submission }, { status: 201 });
};
