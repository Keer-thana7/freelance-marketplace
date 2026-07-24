import Link from "next/link";
import { redirect } from "next/navigation";

import { CreateGigForm } from "@/components/gigs/create-gig-form";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";

export default async function NewGigPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?redirect=/gigs/new");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, name")
    .eq("id", user.id)
    .single();

  if (!profile || (profile.role !== "freelancer" && profile.role !== "both")) {
    return (
      <div className="mx-auto max-w-lg space-y-4 text-center">
        <h1 className="text-3xl font-bold tracking-tight">Freelancers only</h1>
        <p className="text-muted-foreground">
          You need a freelancer or both role to create gigs. Update your account role or sign up as a freelancer.
        </p>
        <Link href="/dashboard" className="inline-block text-sm font-medium underline-offset-4 hover:underline">
          Back to dashboard
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="space-y-1">
        <h1 className="text-3xl font-bold tracking-tight">Create a gig</h1>
        <p className="text-muted-foreground">
          Publish a new service listing as {profile.name}.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Gig details</CardTitle>
          <CardDescription>
            Add a clear title, pricing, and a cover image so clients can find your service.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CreateGigForm />
        </CardContent>
      </Card>
    </div>
  );
}
