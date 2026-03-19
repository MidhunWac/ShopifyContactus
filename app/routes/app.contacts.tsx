import type { LoaderFunctionArgs, ActionFunctionArgs } from "react-router";
import { useLoaderData, useSearchParams, useSubmit } from "react-router";
import {
  AppProvider as PolarisAppProvider,
  Page,
  Card,
  IndexTable,
  Text,
  Badge,
  Filters,
  ChoiceList,
  Pagination,
  EmptyState,
  ButtonGroup,
  Button,
  Tooltip,
  BlockStack,
  Modal,
  InlineStack,
  Box,
  Divider,
} from "@shopify/polaris";
import enTranslations from "@shopify/polaris/locales/en.json";
import "@shopify/polaris/build/esm/styles.css";
import { useState, useCallback } from "react";
import { authenticate } from "../shopify.server";
import {
  listContacts,
  updateContactStatus,
  type ContactType,
  type ContactStatus,
} from "../models/contact.server";
import { submitContact } from "../services/contact.server";

const CONTACT_TYPES: ContactType[] = ["enquiry", "newsletter", "career", "other"];
const CONTACT_STATUSES: ContactStatus[] = ["new", "read", "replied"];

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const url = new URL(request.url);

  const type = (url.searchParams.get("type") as ContactType) || undefined;
  const status = (url.searchParams.get("status") as ContactStatus) || undefined;
  const page = Math.max(1, parseInt(url.searchParams.get("page") || "1", 10));

  const result = await listContacts({
    shop: session.shop,
    type,
    status,
    page,
    limit: 20,
  });

  return {
    ...result,
    currentType: type || "",
    currentStatus: status || "",
  };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const formData = await request.formData();
  const intent = formData.get("intent");

  if (intent === "updateStatus") {
    const id = parseInt(formData.get("id") as string, 10);
    const status = formData.get("status") as ContactStatus;

    if (!id || !CONTACT_STATUSES.includes(status)) {
      return Response.json({ error: "Invalid input" }, { status: 400 });
    }

    await updateContactStatus(id, session.shop, status);
    return Response.json({ success: true });
  }

  if (intent === "createTest") {
    const types: ContactType[] = ["enquiry", "newsletter", "career", "other"];
    const randomType = types[Math.floor(Math.random() * types.length)];
    const i = Math.floor(Math.random() * 1000);

    await submitContact(session.shop, {
      name: `Test User ${i}`,
      email: `test${i}@example.com`,
      phone: `+1234567${String(i).padStart(4, "0")}`,
      message: `This is a test contact submission number ${i}. It was created to verify the contact form system is working correctly.`,
      type: randomType,
    });

    return Response.json({ success: true });
  }

  return Response.json({ error: "Unknown intent" }, { status: 400 });
};

const TYPE_BADGE_TONE: Record<string, "info" | "success" | "warning" | "attention"> = {
  enquiry: "info",
  newsletter: "success",
  career: "warning",
  other: "attention",
};

const STATUS_BADGE_TONE: Record<string, "info" | "success" | "attention" | undefined> = {
  new: "attention",
  read: "info",
  replied: "success",
};

export default function ContactsPage() {
  const {
    submissions,
    total,
    page,
    totalPages,
    currentType,
    currentStatus,
  } = useLoaderData<typeof loader>();

  const [searchParams, setSearchParams] = useSearchParams();
  const submit = useSubmit();

  const [selectedSubmission, setSelectedSubmission] = useState<
    (typeof submissions)[number] | null
  >(null);

  const [typeFilter, setTypeFilter] = useState<string[]>(
    currentType ? [currentType] : [],
  );
  const [statusFilter, setStatusFilter] = useState<string[]>(
    currentStatus ? [currentStatus] : [],
  );

  const handleTypeFilterChange = useCallback(
    (value: string[]) => {
      setTypeFilter(value);
      const params = new URLSearchParams(searchParams);
      if (value.length > 0) {
        params.set("type", value[0]);
      } else {
        params.delete("type");
      }
      params.delete("page");
      setSearchParams(params);
    },
    [searchParams, setSearchParams],
  );

  const handleStatusFilterChange = useCallback(
    (value: string[]) => {
      setStatusFilter(value);
      const params = new URLSearchParams(searchParams);
      if (value.length > 0) {
        params.set("status", value[0]);
      } else {
        params.delete("status");
      }
      params.delete("page");
      setSearchParams(params);
    },
    [searchParams, setSearchParams],
  );

  const handleFiltersClearAll = useCallback(() => {
    setTypeFilter([]);
    setStatusFilter([]);
    setSearchParams({});
  }, [setSearchParams]);

  const handlePagination = useCallback(
    (direction: "next" | "previous") => {
      const params = new URLSearchParams(searchParams);
      const newPage = direction === "next" ? page + 1 : page - 1;
      params.set("page", String(newPage));
      setSearchParams(params);
    },
    [page, searchParams, setSearchParams],
  );

  const handleStatusUpdate = useCallback(
    (id: number, status: ContactStatus) => {
      const formData = new FormData();
      formData.set("intent", "updateStatus");
      formData.set("id", String(id));
      formData.set("status", status);
      submit(formData, { method: "POST" });
    },
    [submit],
  );

  const filters = [
    {
      key: "type",
      label: "Type",
      filter: (
        <ChoiceList
          title="Type"
          titleHidden
          choices={CONTACT_TYPES.map((t) => ({
            label: t.charAt(0).toUpperCase() + t.slice(1),
            value: t,
          }))}
          selected={typeFilter}
          onChange={handleTypeFilterChange}
        />
      ),
      shortcut: true,
    },
    {
      key: "status",
      label: "Status",
      filter: (
        <ChoiceList
          title="Status"
          titleHidden
          choices={CONTACT_STATUSES.map((s) => ({
            label: s.charAt(0).toUpperCase() + s.slice(1),
            value: s,
          }))}
          selected={statusFilter}
          onChange={handleStatusFilterChange}
        />
      ),
      shortcut: true,
    },
  ];

  const appliedFilters = [
    ...(typeFilter.length > 0
      ? [
          {
            key: "type",
            label: `Type: ${typeFilter[0]}`,
            onRemove: () => handleTypeFilterChange([]),
          },
        ]
      : []),
    ...(statusFilter.length > 0
      ? [
          {
            key: "status",
            label: `Status: ${statusFilter[0]}`,
            onRemove: () => handleStatusFilterChange([]),
          },
        ]
      : []),
  ];

  const handleExport = useCallback(async () => {
    const response = await fetch(`/app/contacts/export?${searchParams.toString()}`);
    if (!response.ok) return;
    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `contact-submissions-${new Date().toISOString().split("T")[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  }, [searchParams]);

  const resourceName = {
    singular: "submission",
    plural: "submissions",
  };

  const rowMarkup = submissions.map(
    (submission, index) => {
      const { id, name, email, type, status, message, createdAt } = submission;
      return (
      <IndexTable.Row
        id={String(id)}
        key={id}
        position={index}
        onClick={() => setSelectedSubmission(submission)}
      >
        <IndexTable.Cell>
          <Text variant="bodyMd" fontWeight="bold" as="span">
            {name}
          </Text>
        </IndexTable.Cell>
        <IndexTable.Cell>{email}</IndexTable.Cell>
        <IndexTable.Cell>
          <Badge tone={TYPE_BADGE_TONE[type]}>{type}</Badge>
        </IndexTable.Cell>
        <IndexTable.Cell>
          <Badge tone={STATUS_BADGE_TONE[status]}>{status}</Badge>
        </IndexTable.Cell>
        <IndexTable.Cell>
          <Tooltip content={message}>
            <Text as="span" truncate>
              {message.length > 60 ? message.substring(0, 60) + "..." : message}
            </Text>
          </Tooltip>
        </IndexTable.Cell>
        <IndexTable.Cell>
          {new Date(createdAt).toLocaleDateString()}
        </IndexTable.Cell>
        <IndexTable.Cell>
          <ButtonGroup>
            {status !== "read" && (
              <Button
                size="slim"
                onClick={() => handleStatusUpdate(id, "read")}
              >
                Mark Read
              </Button>
            )}
            {status !== "replied" && (
              <Button
                size="slim"
                onClick={() => handleStatusUpdate(id, "replied")}
              >
                Mark Replied
              </Button>
            )}
          </ButtonGroup>
        </IndexTable.Cell>
      </IndexTable.Row>
      );
    },
  );

  const emptyStateMarkup = (
    <EmptyState
      heading="No contact submissions yet"
      image="https://cdn.shopify.com/s/files/1/0262/4071/2726/files/emptystate-files.png"
    >
      <p>Contact submissions from your storefront will appear here.</p>
    </EmptyState>
  );

  return (
    <PolarisAppProvider i18n={enTranslations}>
      <Page
        title="Contact Submissions"
        subtitle={`${total} total submissions`}
        primaryAction={{
          content: "Export CSV",
          onAction: handleExport,
        }}
        secondaryActions={[
          {
            content: "Create Test Submission",
            onAction: () => {
              const formData = new FormData();
              formData.set("intent", "createTest");
              submit(formData, { method: "POST" });
            },
          },
        ]}
      >
        <BlockStack gap="400">
          <Card padding="0">
            <Filters
              queryValue=""
              onQueryChange={() => {}}
              onQueryClear={() => {}}
              filters={filters}
              appliedFilters={appliedFilters}
              onClearAll={handleFiltersClearAll}
              hideQueryField
            />
            <IndexTable
              resourceName={resourceName}
              itemCount={submissions.length}
              emptyState={emptyStateMarkup}
              headings={[
                { title: "Name" },
                { title: "Email" },
                { title: "Type" },
                { title: "Status" },
                { title: "Message" },
                { title: "Date" },
                { title: "Actions" },
              ]}
              selectable={false}
            >
              {rowMarkup}
            </IndexTable>
          </Card>

          {totalPages > 1 && (
            <div style={{ display: "flex", justifyContent: "center" }}>
              <Pagination
                hasPrevious={page > 1}
                hasNext={page < totalPages}
                onPrevious={() => handlePagination("previous")}
                onNext={() => handlePagination("next")}
              />
            </div>
          )}
        </BlockStack>
      </Page>

      {selectedSubmission && (
        <Modal
          open={!!selectedSubmission}
          onClose={() => setSelectedSubmission(null)}
          title={`Message from ${selectedSubmission.name}`}
          primaryAction={{
            content: selectedSubmission.status !== "replied" ? "Mark Replied" : "Close",
            onAction: () => {
              if (selectedSubmission.status !== "replied") {
                handleStatusUpdate(selectedSubmission.id, "replied");
              }
              setSelectedSubmission(null);
            },
          }}
          secondaryActions={[
            ...(selectedSubmission.status === "new"
              ? [{
                  content: "Mark Read",
                  onAction: () => {
                    handleStatusUpdate(selectedSubmission.id, "read");
                    setSelectedSubmission(null);
                  },
                }]
              : []),
          ]}
        >
          <Modal.Section>
            <BlockStack gap="400">
              <InlineStack gap="400" align="start">
                <BlockStack gap="100">
                  <Text as="span" variant="bodySm" tone="subdued">Name</Text>
                  <Text as="span" variant="bodyMd" fontWeight="semibold">{selectedSubmission.name}</Text>
                </BlockStack>
                <BlockStack gap="100">
                  <Text as="span" variant="bodySm" tone="subdued">Email</Text>
                  <Text as="span" variant="bodyMd">{selectedSubmission.email}</Text>
                </BlockStack>
                {selectedSubmission.phone && (
                  <BlockStack gap="100">
                    <Text as="span" variant="bodySm" tone="subdued">Phone</Text>
                    <Text as="span" variant="bodyMd">{selectedSubmission.phone}</Text>
                  </BlockStack>
                )}
              </InlineStack>

              <InlineStack gap="200">
                <Badge tone={TYPE_BADGE_TONE[selectedSubmission.type]}>
                  {selectedSubmission.type}
                </Badge>
                <Badge tone={STATUS_BADGE_TONE[selectedSubmission.status]}>
                  {selectedSubmission.status}
                </Badge>
              </InlineStack>

              <Divider />

              <BlockStack gap="100">
                <Text as="span" variant="bodySm" tone="subdued">Message</Text>
                <Box padding="300" background="bg-surface-secondary" borderRadius="200">
                  <Text as="p" variant="bodyMd">
                    {selectedSubmission.message}
                  </Text>
                </Box>
              </BlockStack>

              <Text as="span" variant="bodySm" tone="subdued">
                Submitted on {new Date(selectedSubmission.createdAt).toLocaleString()}
              </Text>
            </BlockStack>
          </Modal.Section>
        </Modal>
      )}
    </PolarisAppProvider>
  );
}
