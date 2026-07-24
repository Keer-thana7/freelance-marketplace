import Image from "next/image";
import Link from "next/link";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getCategoryLabel } from "@/lib/constants/gig-categories";
import { formatPrice } from "@/lib/format-price";
import type { Tables } from "@/types/database.types";

type GigWithFreelancer = Tables<"gigs"> & {
  profiles: Pick<Tables<"profiles">, "name" | "avatar_url"> | null;
};

type GigCardProps = {
  gig: GigWithFreelancer;
};

export function GigCard({ gig }: GigCardProps) {
  const imageUrl = gig.images?.[0];
  const freelancerName = gig.profiles?.name ?? "Freelancer";

  return (
    <Link href={`/gigs/${gig.id}`} className="group block h-full">
      <Card className="h-full overflow-hidden transition-shadow hover:shadow-md">
        <div className="relative aspect-[16/10] bg-muted">
          {imageUrl ? (
            <Image
              src={imageUrl}
              alt={gig.title}
              fill
              className="object-cover transition-transform group-hover:scale-[1.02]"
              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
              No image
            </div>
          )}
        </div>
        <CardHeader className="space-y-2 pb-3">
          <div className="flex items-start justify-between gap-2">
            <CardTitle className="line-clamp-2 text-base">{gig.title}</CardTitle>
            <span className="shrink-0 rounded-full bg-secondary px-2 py-0.5 text-xs font-medium">
              {getCategoryLabel(gig.category)}
            </span>
          </div>
          <CardDescription className="line-clamp-2">{gig.description}</CardDescription>
        </CardHeader>
        <CardContent className="flex items-center justify-between pb-5 text-sm">
          <span className="font-semibold">{formatPrice(gig.price)}</span>
          <span className="text-muted-foreground">
            {gig.delivery_days} day{gig.delivery_days === 1 ? "" : "s"} · {freelancerName}
          </span>
        </CardContent>
      </Card>
    </Link>
  );
}
