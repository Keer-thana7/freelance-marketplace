import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getCategoryLabel } from "@/lib/constants/gig-categories";
import { formatPrice } from "@/lib/format-price";
import { createClient } from "@/lib/supabase/server";

type GigDetailPageProps = {
  params: {
    id: string;
  };
};

export default async function GigDetailPage({ params }: GigDetailPageProps) {
  const supabase = createClient();

  const { data: gig, error } = await supabase
    .from("gigs")
    .select("*, profiles(name, avatar_url, bio)")
    .eq("id", params.id)
    .eq("status", "active")
    .single();

  if (error || !gig) {
    notFound();
  }

  const imageUrl = gig.images?.[0];
  const freelancer = gig.profiles;

  return (
    <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr]">
      <div className="space-y-6">
        <div className="relative aspect-[16/10] overflow-hidden rounded-xl border bg-muted">
          {imageUrl ? (
            <Image
              src={imageUrl}
              alt={gig.title}
              fill
              className="object-cover"
              priority
              sizes="(max-width: 1024px) 100vw, 60vw"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-muted-foreground">
              No image available
            </div>
          )}
        </div>

        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-secondary px-3 py-1 text-xs font-medium">
              {getCategoryLabel(gig.category)}
            </span>
            <span className="text-sm text-muted-foreground">
              {gig.delivery_days} day{gig.delivery_days === 1 ? "" : "s"} delivery
            </span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight">{gig.title}</h1>
          <p className="whitespace-pre-wrap text-muted-foreground">{gig.description}</p>
        </div>
      </div>

      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>{formatPrice(gig.price)}</CardTitle>
            <CardDescription>Starting price for this gig</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button className="w-full" disabled>
              Send proposal (coming soon)
            </Button>
            <Button render={<Link href="/gigs" />} variant="outline" className="w-full">
              Back to listings
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>About the freelancer</CardTitle>
            <CardDescription>{freelancer?.name ?? "Freelancer"}</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              {freelancer?.bio ?? "This freelancer has not added a bio yet."}
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
