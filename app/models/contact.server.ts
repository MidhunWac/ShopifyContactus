import db from "../db.server";

export type ContactType = "enquiry" | "newsletter" | "career" | "other";
export type ContactStatus = "new" | "read" | "replied";

export const CONTACT_TYPES: ContactType[] = [
  "enquiry",
  "newsletter",
  "career",
  "other",
];
export const CONTACT_STATUSES: ContactStatus[] = ["new", "read", "replied"];

export interface CreateContactInput {
  shop: string;
  name: string;
  email: string;
  phone?: string;
  message: string;
  type: ContactType;
}

export interface ListContactsParams {
  shop: string;
  type?: ContactType;
  status?: ContactStatus;
  page?: number;
  limit?: number;
}

export async function createContact(input: CreateContactInput) {
  return db.contactSubmission.create({
    data: {
      shop: input.shop,
      name: input.name,
      email: input.email,
      phone: input.phone || null,
      message: input.message,
      type: input.type,
      status: "new",
    },
  });
}

export async function listContacts({
  shop,
  type,
  status,
  page = 1,
  limit = 20,
}: ListContactsParams) {
  const where: Record<string, string> = { shop };
  if (type) where.type = type;
  if (status) where.status = status;

  const [submissions, total] = await Promise.all([
    db.contactSubmission.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    db.contactSubmission.count({ where }),
  ]);

  return {
    submissions,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}

export async function getContactById(id: number, shop: string) {
  return db.contactSubmission.findFirst({
    where: { id, shop },
  });
}

export async function updateContactStatus(
  id: number,
  shop: string,
  status: ContactStatus,
) {
  return db.contactSubmission.updateMany({
    where: { id, shop },
    data: { status },
  });
}

export async function deleteContactsByShop(shop: string) {
  return db.contactSubmission.deleteMany({
    where: { shop },
  });
}

export async function getAllContactsForExport(
  shop: string,
  type?: ContactType,
) {
  const where: Record<string, string> = { shop };
  if (type) where.type = type;

  return db.contactSubmission.findMany({
    where,
    orderBy: { createdAt: "desc" },
  });
}
