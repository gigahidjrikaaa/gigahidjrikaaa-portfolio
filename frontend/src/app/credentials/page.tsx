// src/app/credentials/page.tsx
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import Awards from "@/components/Awards";
import Certificates from "@/components/Certificates";
import Clients from "@/components/Clients";
import PressMentions from "@/components/PressMentions";
import GitHubIntegration from "@/components/GitHubIntegration";
import Stories from "@/components/Stories";
import VisitorMap from "@/components/VisitorMap";
import { SITE_URL } from "@/lib/site";

const siteUrl = SITE_URL;

export const metadata: Metadata = {
  title: "Credentials",
  description:
    "Certificates, awards, press mentions, client work, and the stories behind them.",
  alternates: {
    canonical: `${siteUrl}/credentials`,
  },
  openGraph: {
    title: "Credentials",
    description:
      "Certificates, awards, press mentions, client work, and the stories behind them.",
    url: `${siteUrl}/credentials`,
    type: "website",
  },
};

export default function CredentialsPage() {
  return (
    <>
      <header className="bg-zinc-50 pb-16 pt-32 md:pb-20 md:pt-40">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-medium text-zinc-500 transition-colors hover:text-zinc-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
            Back to home
          </Link>
          <h1 className="mt-6 text-4xl font-semibold tracking-tight text-zinc-900 md:text-5xl">
            Credentials
          </h1>
          <p className="mt-4 max-w-[60ch] text-base leading-relaxed text-zinc-600">
            Certificates, awards, press mentions, client work, and the stories
            behind them.
          </p>
        </div>
      </header>

      <Awards />

      <Certificates />

      <Clients />

      <PressMentions />

      <GitHubIntegration />

      <Stories />

      <VisitorMap />
    </>
  );
}
