import type { LoaderFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import { getAllContactsForExport, type ContactType } from "../models/contact.server";
import { contactToCsvRow, CSV_HEADER } from "../services/contact.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const url = new URL(request.url);
  const type = (url.searchParams.get("type") as ContactType) || undefined;

  const contacts = await getAllContactsForExport(session.shop, type);

  const csvRows = [CSV_HEADER, ...contacts.map(contactToCsvRow)];
  const csvContent = csvRows.join("\n");

  const filename = `contact-submissions-${new Date().toISOString().split("T")[0]}.csv`;

  return new Response(csvContent, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
};
