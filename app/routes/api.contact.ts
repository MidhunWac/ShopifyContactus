import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import { listContacts, type ContactType } from "../models/contact.server";
import { submitContact } from "../services/contact.server";

// GET /api/contact?type=enquiry&page=1&limit=20
export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const url = new URL(request.url);

  const type = (url.searchParams.get("type") as ContactType) || undefined;
  const page = Math.max(1, parseInt(url.searchParams.get("page") || "1", 10));
  const limit = Math.min(100, Math.max(1, parseInt(url.searchParams.get("limit") || "20", 10)));

  const result = await listContacts({
    shop: session.shop,
    type,
    page,
    limit,
  });

  return Response.json(result);
};

// POST /api/contact
export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await authenticate.admin(request);

  if (request.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  const body = await request.json();
  const result = await submitContact(session.shop, body);

  if (!result.success) {
    return Response.json({ errors: result.errors }, { status: 400 });
  }

  return Response.json({ submission: result.submission }, { status: 201 });
};
