import {
  createContact,
  CONTACT_TYPES,
  type ContactType,
  type CreateContactInput,
} from "../models/contact.server";

interface ValidationError {
  field: string;
  message: string;
}

export function validateContactInput(
  data: Record<string, unknown>,
): { valid: true; data: Omit<CreateContactInput, "shop"> } | { valid: false; errors: ValidationError[] } {
  const errors: ValidationError[] = [];

  const name = String(data.name || "").trim();
  const email = String(data.email || "").trim();
  const phone = data.phone ? String(data.phone).trim() : undefined;
  const message = String(data.message || "").trim();
  const type = String(data.type || "").trim() as ContactType;

  if (!name || name.length < 2) {
    errors.push({ field: "name", message: "Name must be at least 2 characters" });
  }
  if (name.length > 200) {
    errors.push({ field: "name", message: "Name must be under 200 characters" });
  }

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.push({ field: "email", message: "Valid email is required" });
  }

  if (phone && !/^\+?[\d\s\-().]{7,20}$/.test(phone)) {
    errors.push({ field: "phone", message: "Invalid phone number format" });
  }

  if (!message || message.length < 10) {
    errors.push({ field: "message", message: "Message must be at least 10 characters" });
  }
  if (message.length > 5000) {
    errors.push({ field: "message", message: "Message must be under 5000 characters" });
  }

  if (!CONTACT_TYPES.includes(type)) {
    errors.push({ field: "type", message: `Type must be one of: ${CONTACT_TYPES.join(", ")}` });
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    data: { name, email, phone, message, type },
  };
}

export async function submitContact(shop: string, data: Record<string, unknown>) {
  const result = validateContactInput(data);

  if (!result.valid) {
    return { success: false, errors: result.errors };
  }

  const submission = await createContact({
    shop,
    ...result.data,
  });

  return { success: true, submission };
}

export function contactToCsvRow(contact: {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  message: string;
  type: string;
  status: string;
  createdAt: Date | string;
}): string {
  const escapeCsv = (val: string) => {
    if (val.includes(",") || val.includes('"') || val.includes("\n")) {
      return `"${val.replace(/"/g, '""')}"`;
    }
    return val;
  };

  return [
    contact.id,
    escapeCsv(contact.name),
    escapeCsv(contact.email),
    escapeCsv(contact.phone || ""),
    escapeCsv(contact.message),
    escapeCsv(contact.type),
    escapeCsv(contact.status),
    new Date(contact.createdAt).toISOString(),
  ].join(",");
}

export const CSV_HEADER = "ID,Name,Email,Phone,Message,Type,Status,Created At";
