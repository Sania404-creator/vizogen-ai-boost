import {
  Facebook,
  Instagram,
  Linkedin,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Youtube,
} from "lucide-react";
import { Link } from "@tanstack/react-router";
import logoAsset from "@/assets/vizogen-logo.png.asset.json";
import { site } from "@/lib/site.config";

const columns = [
  {
    title: "Platform",
    items: [
      { label: "Features", to: "/" },
      { label: "Pricing", to: "/pricing" },
      { label: "AI Post Generation", to: "/features/ai-post-generation" },
      { label: "Smart Scheduling", to: "/features/smart-scheduling" },
      { label: "Review Management", to: "/features/review-management" },
      { label: "Magic QR", to: "/features/magic-qr" },
    ],
  },
  {
    title: "Company",
    items: [
      { label: "Blog", to: "/blog" },
      { label: "Local SEO", to: "/services/local-seo" },
      { label: "GBP Guide", to: "/how-to-connect-gbp" },
      { label: "Official Partner", to: "/official-partner" },
      { label: "Become a Partner", to: "/partner" },
      { label: "Book a demo", to: "/demo" },
      { label: "Log in", to: "/login" },
    ],
  },
  {
    title: "Our Products",
    items: site.products.map((p) => ({ label: p.name, to: p.to, badge: p.badge ?? undefined })),
  },
  {
    title: "Legal",
    items: [
      { label: "Privacy Policy", to: "/privacy-policy" },
      { label: "Terms & Conditions", to: "/terms-and-conditions" },
    ],
  },
];

const socials = [
  { icon: Instagram, label: "Instagram" },
  { icon: Facebook, label: "Facebook" },
  { icon: Linkedin, label: "LinkedIn" },
  { icon: Youtube, label: "YouTube" },
];

export function Footer({ backedBy }: { backedBy?: string }) {
  return (
    <footer className="relative bg-navy pt-16 text-navy-foreground">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-12 sm:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr_1.2fr_1fr_1.2fr]">
          <div>
            <div className="flex items-center gap-2">
              <img
                src={logoAsset.url}
                alt="Vizogen"
                className="h-11 w-auto rounded-lg bg-white/95 px-2 py-1 object-contain shadow-soft sm:h-12"
              />
            </div>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-navy-foreground/65">
              AI automation for Google Business Profiles — daily posts, authentic reviews and
              local ranking growth on autopilot.
            </p>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-navy-foreground/65">
              Vizogen.in is owned and operated by NG Marketing Solution.
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href="https://login.vizogen.in/sign-in"
                className="flex items-center gap-2 rounded-xl border border-navy-foreground/15 bg-navy-foreground/5 px-4 py-2.5 text-xs font-semibold transition-colors hover:bg-navy-foreground/10"
              >
                Start Free Trial
              </a>
              <Link
                to="/login"
                className="flex items-center gap-2 rounded-xl border border-navy-foreground/15 bg-navy-foreground/5 px-4 py-2.5 text-xs font-semibold transition-colors hover:bg-navy-foreground/10"
              >
                Sign In
              </Link>
            </div>

          </div>

          {columns.map((col) => (
            <div key={col.title}>
              <p className="text-sm font-semibold">{col.title}</p>
              <ul className="mt-4 space-y-3">
                {col.items.map((item) => (
                  <li key={item.label}>
                    <Link
                      to={item.to}
                      className="text-sm text-navy-foreground/65 underline-offset-4 transition-colors hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
                    >
                      {item.label}
                      {"badge" in item && item.badge ? (
                        <span className={`ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${item.badge !== "Coming Soon" ? "gradient-brand text-primary-foreground" : "bg-navy-foreground/10 text-navy-foreground"}`}>{item.badge}</span>
                      ) : null}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <div>
            <p className="text-sm font-semibold">Connect With Us</p>
            <ul className="mt-4 space-y-3 text-sm text-navy-foreground/65">
              <li className="flex gap-2.5">
                <Mail className="mt-0.5 size-4 shrink-0 text-primary" />
                <a href="mailto:info.vizogen@gmail.com" className="min-w-0 break-all hover:text-navy-foreground">
                  info.vizogen@gmail.com
                </a>
              </li>
              <li className="flex gap-2.5">
                <Phone className="mt-0.5 size-4 shrink-0 text-primary" />
                <a href="tel:+918488918358" className="hover:text-navy-foreground">
                  +91 84889 18358
                </a>
              </li>
              <li className="flex gap-2.5">
                <MapPin className="mt-0.5 size-4 shrink-0 text-primary" />
                <span className="min-w-0">
                  Tower-B, RK ICONIC, 923, 150 Feet Ring Rd, nr. Ayodhya Chowk, Sheetal Park, Puneet Nagar, Bajrang Wadi, Rajkot, Gujarat 360006
                </span>
              </li>

            </ul>
            <div className="mt-6 flex gap-2">
              {socials.map((s) => (
                <a
                  key={s.label}
                  href="#"
                  aria-label={s.label}
                  className="grid size-9 place-items-center rounded-full border border-navy-foreground/15 bg-navy-foreground/5 transition-all duration-300 hover:-translate-y-1 hover:bg-navy-foreground/10"
                >
                  <s.icon className="size-4" />
                </a>
              ))}
            </div>
          </div>
        </div>

        {backedBy ? (
          <div className="mt-14 border-t border-navy-foreground/10 py-6 text-center text-xs text-navy-foreground/55 sm:flex sm:flex-wrap sm:items-center sm:justify-center sm:gap-x-2">
            <p>© {new Date().getFullYear()} Vizogen.in. All rights reserved.</p>
            <span className="hidden sm:inline">·</span>
            <p className="mt-1 sm:mt-0">
              Operated by <span className="font-semibold text-navy-foreground/80">NG Marketing Solution</span>
            </p>
            <span className="hidden sm:inline">·</span>
            <p className="mt-1 sm:mt-0">
              Backed by <span className="font-semibold text-navy-foreground/80">{backedBy}</span>
            </p>
          </div>
        ) : (
          <div className="mt-14 border-t border-navy-foreground/10 py-6 text-center text-xs text-navy-foreground/55">
            © {new Date().getFullYear()} Vizogen.in, operated by NG Marketing Solution. All rights
            reserved.
          </div>
        )}
      </div>

      <a
        href="https://wa.me/918488918358"
        aria-label="Chat on WhatsApp"
        className="fixed bottom-5 right-5 z-50 grid size-14 place-items-center rounded-full gradient-brand text-primary-foreground shadow-glow transition-transform hover:scale-110"
      >
        <MessageCircle className="size-6" />
      </a>

    </footer>
  );
}
