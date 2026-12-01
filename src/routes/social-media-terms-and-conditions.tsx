import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/site/legal-page";
import { SOCIAL_MEDIA_TERMS_SECTIONS } from "@/lib/social-media-terms";
import { SITE_URL } from "@/lib/aeo";

const title = "Social Media Terms & Conditions | NG Marketing Solution — Vizogen";
const description = "Terms for NG Marketing Solution social media services: 50% advance payment, scope, approvals, revisions, advertising costs, content rights and cancellation.";

export const Route = createFileRoute("/social-media-terms-and-conditions")({
  head: () => ({
    meta: [
      { title }, { name: "description", content: description },
      { property: "og:title", content: title }, { property: "og:description", content: description },
      { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/social-media-terms-and-conditions` }],
  }),
  component: SocialMediaTermsPage,
});

function SocialMediaTermsPage() {
  return <LegalPage
    heading="Social Media Terms & Conditions"
    effectiveDate="1 December 2026"
    sections={[
      { id: "introduction", title: "Social media services by NG Marketing Solution", body: <p>These terms apply to social media services supplied by NG Marketing Solution under the Vizogen brand. The accepted bill/proposal defines the services, platforms, deliverables and price. Any expressly agreed written variation takes precedence over these standard terms.</p> },
      ...SOCIAL_MEDIA_TERMS_SECTIONS.map((section, i) => ({ id: `social-media-${i + 1}`, title: `${i + 1}. ${section.title}`, body: <p>{section.text}</p> })),
    ]}
    closing="Accepting and signing your bill/proposal confirms agreement to the listed services and payment terms. Work begins only after receipt of the 50% advance and required account access."
    footerNote="NG Marketing Solution · info.vizogen@gmail.com · +91 84889 18358"
  />;
}