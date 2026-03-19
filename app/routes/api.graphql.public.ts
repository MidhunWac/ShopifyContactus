import type { ActionFunctionArgs } from "react-router";
import { graphql, buildSchema } from "graphql";
import { authenticate } from "../shopify.server";
import {
  createContact,
  CONTACT_TYPES,
  type ContactType,
} from "../models/contact.server";

const schema = buildSchema(`
  enum ContactType {
    enquiry
    newsletter
    career
    other
  }

  type ContactSubmission {
    id: Int!
    name: String!
    email: String!
    phone: String
    message: String!
    type: ContactType!
    createdAt: String!
  }

  type CreateContactResult {
    success: Boolean!
    submission: ContactSubmission
    errors: [ValidationError!]
  }

  type ValidationError {
    field: String!
    message: String!
  }

  type Mutation {
    submitContact(
      name: String!
      email: String!
      phone: String
      message: String!
      type: ContactType!
    ): CreateContactResult!
  }

  type Query {
    _empty: String
  }
`);

function createResolvers(shop: string) {
  return {
    submitContact: async (args: {
      name: string;
      email: string;
      phone?: string;
      message: string;
      type: ContactType;
    }) => {
      const { name, email, phone, message, type } = args;
      const errors: { field: string; message: string }[] = [];

      if (!name || name.trim().length < 2) {
        errors.push({ field: "name", message: "Name must be at least 2 characters" });
      }
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        errors.push({ field: "email", message: "Valid email is required" });
      }
      if (phone && !/^\+?[\d\s\-().]{7,20}$/.test(phone)) {
        errors.push({ field: "phone", message: "Invalid phone number format" });
      }
      if (!message || message.trim().length < 10) {
        errors.push({ field: "message", message: "Message must be at least 10 characters" });
      }
      if (!CONTACT_TYPES.includes(type)) {
        errors.push({ field: "type", message: `Type must be one of: ${CONTACT_TYPES.join(", ")}` });
      }

      if (errors.length > 0) {
        return { success: false, submission: null, errors };
      }

      const submission = await createContact({
        shop,
        name: name.trim(),
        email: email.trim(),
        phone: phone?.trim(),
        message: message.trim(),
        type,
      });

      return {
        success: true,
        submission: {
          ...submission,
          createdAt: new Date(submission.createdAt).toISOString(),
        },
        errors: null,
      };
    },

    _empty: () => null,
  };
}

// POST /api/graphql/public
export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await authenticate.public.appProxy(request);

  if (!session) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (request.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  const body = await request.json();
  const { query, variables } = body;

  if (!query) {
    return Response.json({ error: "Query is required" }, { status: 400 });
  }

  const root = createResolvers(session.shop);

  const result = await graphql({
    schema,
    source: query,
    rootValue: root,
    variableValues: variables,
  });

  return Response.json(result);
};
