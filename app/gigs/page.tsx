import Link from "next/link";
import { Suspense } from "react";

import { GigCard } from "@/components/gigs/gig-card";
import { GigFilters } from "@/components/gigs/gig-filters";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";

type GigsPageProps = {
  searchParams?: {
    q?: string;
    category?: string;
  };
};

export default async function GigsPage({ searchParams }: GigsPageProps) {
  const supabase = createClient();
  const query = searchParams?.q?.trim() ?? "";
  const category = searchParams?.category?.trim() ?? "";

  let gigsQuery = supabase
    .from("gigs")
    .select("*, profiles(name, avatar_url)")
    .eq("status", "active")
    .order("created_at", { ascending: false });

  if (category) {
    gigsQuery = gigsQuery.eq("category", category);
  }

  if (query) {
    gigsQuery = gigsQuery.or(`title.ilike.%${query}%,description.ilike.%${query}%`);
  }

  const { data: gigs, error } = await gigsQuery;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight">Browse Gigs</h1>
          <p className="text-muted-foreground">
            Discover active freelancer services and send a proposal.
          </p>
        </div>
        <Button render={<Link href="/gigs/new" />} variant="outline">
          Create a gig
        </Button>
      </div>

      <Suspense fallback={<div className="h-24 rounded-xl border bg-muted/30" />}>
        <GigFilters />
      </Suspense>

      {error ? (
        <p className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          Failed to load gigs: {error.message}
        </p>
      ) : null}

      {!error && (!gigs || gigs.length === 0) ? (
        <div className="rounded-xl border border-dashed px-6 py-12 text-center">
          <p className="text-lg font-medium">No gigs found</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Try adjusting your search or create the first gig.
          </p>
        </div>
      ) : null}

      {gigs && gigs.length > 0 ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {gigs.map((gig) => (
            <GigCard key={gig.id} gig={gig} />
          ))}
        </div>
      ) : null}
    </div>
  );
}
