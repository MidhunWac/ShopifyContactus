import type { ActionFunctionArgs } from "react-router";
import {
  graphql,
  buildSchema,
  type GraphQLResolveInfo,
} from "graphql";
import { authenticate } from "../shopify.server";
import {
  listContacts,
  createContact,
  getContactById,
  updateContactStatus,
  deleteContactsByShop,
  type ContactType,
  type ContactStatus,
  CONTACT_TYPES,
  CONTACT_STATUSES,
} from "../models/contact.server";

const schema = buildSchema(`
  enum ContactType {
    enquiry
    newsletter
    career
    other
  }

  enum ContactStatus {
    new
    read
    replied
  }

  type ContactSubmission {
    id: Int!
    shop: String!
    name: String!
    email: String!
    phone: String
    message: String!
    type: ContactType!
    status: ContactStatus!
    createdAt: String!
  }

  type ContactListResult {
    submissions: [ContactSubmission!]!
    total: Int!
    page: Int!
    limit: Int!
    totalPages: Int!
  }

  input CreateContactInput {
    name: String!
    email: String!
    phone: String
    message: String!
    type: ContactType!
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

  type UpdateStatusResult {
    success: Boolean!
  }

  type Query {
    contactSubmissions(type: ContactType, status: ContactStatus, page: Int, limit: Int): ContactListResult!
    contactSubmission(id: Int!): ContactSubmission
  }

  type Mutation {
    createContactSubmission(input: CreateContactInput!): CreateContactResult!
    updateContactStatus(id: Int!, status: ContactStatus!): UpdateStatusResult!
  }
`);

function createResolvers(shop: string) {
  return {
    // Queries
    contactSubmissions: async (args: {
      type?: ContactType;
      status?: ContactStatus;
      page?: number;
      limit?: number;
    }) => {
      const result = await listContacts({
        shop,
        type: args.type,
        status: args.status,
        page: args.page || 1,
        limit: Math.min(100, Math.max(1, args.limit || 20)),
      });

      return {
        ...result,
        submissions: result.submissions.map((s) => ({
          ...s,
          createdAt: new Date(s.createdAt).toISOString(),
        })),
      };
    },

    contactSubmission: async (args: { id: number }) => {
      const contact = await getContactById(args.id, shop);
      if (!contact) return null;
      return {
        ...contact,
        createdAt: new Date(contact.createdAt).toISOString(),
      };
    },

    // Mutations
    createContactSubmission: async (args: {
      input: {
        name: string;
        email: string;
        phone?: string;
        message: string;
        type: ContactType;
      };
    }) => {
      const { name, email, phone, message, type } = args.input;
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

    updateContactStatus: async (args: { id: number; status: ContactStatus }) => {
      if (!CONTACT_STATUSES.includes(args.status)) {
        return { success: false };
      }
      await updateContactStatus(args.id, shop, args.status);
      return { success: true };
    },
  };
}

// POST /api/graphql
export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await authenticate.admin(request);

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
