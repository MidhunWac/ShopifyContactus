import type { LoaderFunctionArgs } from "react-router";
import { useEffect } from "react";
import { useNavigate } from "react-router";
import { authenticate } from "../shopify.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  await authenticate.admin(request);
  return null;
};

export default function AppIndex() {
  const navigate = useNavigate();

  useEffect(() => {
    navigate("/app/contacts", { replace: true });
  }, [navigate]);

  return null;
}
