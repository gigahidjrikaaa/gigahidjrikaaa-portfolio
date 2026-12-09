import type { Metadata } from "next";
import VouchForm from "./VouchForm";

export const metadata: Metadata = {
  title: "Vouch for Giga Hidjrika",
  description:
    "Worked with Giga? Leave a vouch — your words help future partners understand what it's like to build together. Every vouch is reviewed before it goes live.",
  alternates: {
    canonical: "/vouch",
  },
  openGraph: {
    title: "Vouch for Giga Hidjrika",
    description:
      "Worked with Giga? Leave a vouch — your words help future partners understand what it's like to build together.",
    url: "/vouch",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Vouch for Giga Hidjrika",
    description:
      "Worked with Giga? Leave a vouch — your words help future partners understand what it's like to build together.",
  },
};

export default function VouchPage() {
  return <VouchForm />;
}
