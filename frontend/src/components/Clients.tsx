"use client";

import { useRef } from "react";
import { motion } from "framer-motion";
import { apiService, ClientResponse } from "@/services/api";
import { useApiData } from "@/hooks/useApiData";
import { EASE_OUT } from "@/lib/motion";
import { decodeEntities, isRenderableImage } from "@/lib/text";

const copy = {
  title: "Clients",
  subtitle: "Companies and organizations I have had the privilege to build with, contribute to, and deliver value for.",
};

// ---------------------------------------------------------------------------
// Quiet client item: the logo when there is one, the name when there is not.
// ---------------------------------------------------------------------------
const ClientItem = ({ client }: { client: ClientResponse }) => {
  const name = decodeEntities(client.name);
  const description = decodeEntities(client.description);
  const hasLogo = isRenderableImage(client.logo_url);

  return (
    <a
      href={client.website_url || "#"}
      target={client.website_url ? "_blank" : undefined}
      rel={client.website_url ? "noopener noreferrer" : undefined}
      title={description || name}
      className="group inline-flex items-center gap-2.5"
    >
      {hasLogo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={client.logo_url}
          alt={name}
          className="h-7 max-w-[140px] object-contain opacity-70 transition-opacity group-hover:opacity-100"
        />
      ) : (
        <span className="text-sm font-semibold text-zinc-500 transition-colors group-hover:text-zinc-900">
          {name}
        </span>
      )}
      {hasLogo && <span className="sr-only">{name}</span>}
    </a>
  );
};

// ---------------------------------------------------------------------------
// Main section
// ---------------------------------------------------------------------------
const Clients = () => {
  // Optional social-proof content: stays collapsed while loading or on error
  // so the page never shows an empty section shell.
  const { data: clientsData, loading } = useApiData<ClientResponse[]>(() => apiService.getClients());
  const clients = clientsData ?? [];

  const sectionRef = useRef<HTMLDivElement>(null);

  if (loading || clients.length === 0) return null;

  // Featured clients lead the row; the rest follow in display order.
  const ordered = [...clients].sort((a, b) => {
    if (a.is_featured !== b.is_featured) return a.is_featured ? -1 : 1;
    return (a.display_order || 0) - (b.display_order || 0);
  });

  return (
    <section
      id="clients"
      ref={sectionRef}
      className="bg-white py-24 md:py-32"
    >
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, ease: EASE_OUT }}
          className="mb-14 md:mb-20"
        >
          <h2 className="text-3xl md:text-5xl font-semibold tracking-tight text-zinc-900">
            {copy.title}
          </h2>
          <p className="mt-4 max-w-[60ch] text-zinc-600 leading-relaxed">{copy.subtitle}</p>
        </motion.div>

        {/* Quiet logo/name row */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, ease: EASE_OUT }}
          className="flex flex-wrap items-center gap-x-10 gap-y-6 border-t border-zinc-200 pt-10"
        >
          {ordered.map((client) => (
            <ClientItem key={client.id} client={client} />
          ))}
        </motion.div>
      </div>
    </section>
  );
};

export default Clients;
