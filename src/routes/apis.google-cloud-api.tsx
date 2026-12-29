import { createFileRoute } from "@tanstack/react-router";
import { ApiShell, ApiCard, API_PRODUCTS } from "@/components/apis/api-page";
const title = "Google Cloud API | Vizogen";
const description = "Explore Vizogen Google Cloud API pricing and pay the displayed amount through your preferred UPI app.";
export const Route = createFileRoute("/apis/google-cloud-api")({
  head: () => ({ meta: [{ title }, { name: "description", content: description }, { property: "og:title", content: title }, { property: "og:description", content: description }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: () => (<ApiShell title="Google Cloud API"><ApiCard p={API_PRODUCTS[2]!} detail /></ApiShell>),
});
