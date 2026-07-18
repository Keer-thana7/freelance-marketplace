import Link from "next/link";

import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <div className="flex flex-col items-center gap-8 py-12 text-center sm:items-start sm:text-left">
      <div className="space-y-4">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
          Find talent. Get work done.
        </h1>
        <p className="max-w-xl text-lg text-muted-foreground">
          Browse freelancer gigs, send proposals, and manage orders — all in one
          place.
        </p>
      </div>

      <div className="flex flex-wrap gap-3">
        <Button render={<Link href="/gigs" />}>Browse Gigs</Button>
        <Button render={<Link href="/login" />} variant="outline">
          Get Started
        </Button>
      </div>
    </div>
  );
}
