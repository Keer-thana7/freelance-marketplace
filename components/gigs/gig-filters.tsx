"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";

import { GIG_CATEGORIES } from "@/lib/constants/gig-categories";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";

export function GigFilters() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const currentQuery = searchParams.get("q") ?? "";
  const currentCategory = searchParams.get("category") ?? "";

  function updateFilters(formData: FormData) {
    const params = new URLSearchParams();

    const q = String(formData.get("q") ?? "").trim();
    const category = String(formData.get("category") ?? "");

    if (q) params.set("q", q);
    if (category) params.set("category", category);

    startTransition(() => {
      router.push(params.toString() ? `/gigs?${params.toString()}` : "/gigs");
    });
  }

  function clearFilters() {
    startTransition(() => {
      router.push("/gigs");
    });
  }

  return (
    <form action={updateFilters} className="grid gap-4 rounded-xl border bg-card p-4 sm:grid-cols-[1fr_180px_auto_auto] sm:items-end">
      <div className="space-y-2">
        <Label htmlFor="q">Search</Label>
        <Input
          id="q"
          name="q"
          defaultValue={currentQuery}
          placeholder="Search by title or description"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="category">Category</Label>
        <Select id="category" name="category" defaultValue={currentCategory}>
          <option value="">All categories</option>
          {GIG_CATEGORIES.map((category) => (
            <option key={category.value} value={category.value}>
              {category.label}
            </option>
          ))}
        </Select>
      </div>

      <Button type="submit" disabled={isPending}>
        {isPending ? "Filtering..." : "Apply"}
      </Button>

      <Button
        type="button"
        variant="outline"
        disabled={isPending || (!currentQuery && !currentCategory)}
        onClick={clearFilters}
      >
        Clear
      </Button>
    </form>
  );
}
