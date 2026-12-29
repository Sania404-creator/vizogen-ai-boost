import { createFileRoute } from "@tanstack/react-router";
import { ApiShell, ApiCard, API_PRODUCTS } from "@/components/apis/api-page";
const title = "Claude API | Vizogen";
const description = "Explore Vizogen Claude API pricing and pay the displayed amount through your preferred UPI app.";
export const Route = createFileRoute("/apis/claude-api")({
  head: () => ({ meta: [{ title }, { name: "description", content: description }, { property: "og:title", content: title }, { property: "og:description", content: description }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: () => (<ApiShell title="Claude API"><ApiCard p={API_PRODUCTS[3]!} detail /></ApiShell>),
});
