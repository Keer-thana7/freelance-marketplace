"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { GIG_CATEGORIES } from "@/lib/constants/gig-categories";
import { createClient } from "@/lib/supabase/server";

export type CreateGigState = {
  error?: string;
};

export async function createGig(
  _prevState: CreateGigState,
  formData: FormData
): Promise<CreateGigState> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?redirect=/gigs/new");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (!profile || (profile.role !== "freelancer" && profile.role !== "both")) {
    return { error: "Only freelancers can create gigs." };
  }

  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const category = String(formData.get("category") ?? "");
  const price = Number(formData.get("price"));
  const deliveryDays = Number(formData.get("delivery_days"));
  const imageUrl = String(formData.get("image_url") ?? "").trim();

  if (!title || !description || !category || !imageUrl) {
    return { error: "All fields including an image are required." };
  }

  if (!GIG_CATEGORIES.some((item) => item.value === category)) {
    return { error: "Please select a valid category." };
  }

  if (!Number.isFinite(price) || price < 0) {
    return { error: "Please enter a valid price." };
  }

  if (!Number.isInteger(deliveryDays) || deliveryDays <= 0) {
    return { error: "Delivery days must be a positive whole number." };
  }

  const { data: gig, error } = await supabase
    .from("gigs")
    .insert({
      freelancer_id: user.id,
      title,
      description,
      category,
      price,
      delivery_days: deliveryDays,
      images: [imageUrl],
      status: "active",
    })
    .select("id")
    .single();

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/gigs");
  redirect(`/gigs/${gig.id}`);
}
