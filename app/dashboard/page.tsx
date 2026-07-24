import Link from "next/link";
import { redirect } from "next/navigation";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";

export default async function DashboardPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?redirect=/dashboard");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("name, role")
    .eq("id", user.id)
    .single();

  const canCreateGigs =
    profile?.role === "freelancer" || profile?.role === "both";

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground">
          Welcome back{profile?.name ? `, ${profile.name}` : ""}.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Your profile</CardTitle>
            <CardDescription>Account role and quick links</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p>
              <span className="font-medium">Role:</span>{" "}
              <span className="capitalize">{profile?.role ?? "unknown"}</span>
            </p>
            <p>
              <span className="font-medium">Email:</span> {user.email}
            </p>
            <Button render={<Link href="/gigs" />} variant="outline" size="sm">
              Browse gigs
            </Button>
          </CardContent>
        </Card>

        {canCreateGigs ? (
          <Card>
            <CardHeader>
              <CardTitle>Freelancer tools</CardTitle>
              <CardDescription>Create and manage your service listings</CardDescription>
            </CardHeader>
            <CardContent>
              <Button render={<Link href="/gigs/new" />}>Create a new gig</Button>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>Client tools</CardTitle>
              <CardDescription>Find freelancers and send proposals</CardDescription>
            </CardHeader>
            <CardContent>
              <Button render={<Link href="/gigs" />}>Browse gigs</Button>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
