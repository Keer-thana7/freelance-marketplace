"use client";

import { useState } from "react";
import { useFormState, useFormStatus } from "react-dom";

import { createGig, type CreateGigState } from "@/lib/actions/gigs";
import { GIG_CATEGORIES } from "@/lib/constants/gig-categories";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

const initialState: CreateGigState = {};

function SubmitButton({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();

  return (
    <Button type="submit" disabled={pending || disabled}>
      {pending ? "Creating gig..." : "Publish gig"}
    </Button>
  );
}

export function CreateGigForm() {
  const [state, formAction] = useFormState(createGig, initialState);
  const [imageUrl, setImageUrl] = useState("");
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  async function handleImageChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setUploadError(null);
    setIsUploading(true);

    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setUploadError("You must be logged in to upload an image.");
        return;
      }

      const extension = file.name.split(".").pop() ?? "jpg";
      const filePath = `${user.id}/${crypto.randomUUID()}.${extension}`;

      const { error: uploadErrorResult } = await supabase.storage
        .from("gig-images")
        .upload(filePath, file, {
          cacheControl: "3600",
          upsert: false,
        });

      if (uploadErrorResult) {
        setUploadError(uploadErrorResult.message);
        setImageUrl("");
        return;
      }

      const {
        data: { publicUrl },
      } = supabase.storage.from("gig-images").getPublicUrl(filePath);

      setImageUrl(publicUrl);
    } catch {
      setUploadError("Image upload failed. Please try again.");
      setImageUrl("");
    } finally {
      setIsUploading(false);
    }
  }

  return (
    <form action={formAction} className="space-y-5">
      <input type="hidden" name="image_url" value={imageUrl} />

      <div className="space-y-2">
        <Label htmlFor="title">Title</Label>
        <Input id="title" name="title" required maxLength={120} placeholder="I will design a modern logo" />
      </div>

      <div className="space-y-2">
        <Label htmlFor="description">Description</Label>
        <Textarea
          id="description"
          name="description"
          required
          rows={6}
          placeholder="Describe what you offer, deliverables, and process."
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="category">Category</Label>
          <Select id="category" name="category" required defaultValue="">
            <option value="" disabled>
              Select a category
            </option>
            {GIG_CATEGORIES.map((category) => (
              <option key={category.value} value={category.value}>
                {category.label}
              </option>
            ))}
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="price">Price (INR)</Label>
          <Input id="price" name="price" type="number" min="0" step="1" required placeholder="999" />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="delivery_days">Delivery days</Label>
          <Input
            id="delivery_days"
            name="delivery_days"
            type="number"
            min="1"
            step="1"
            required
            placeholder="3"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="image">Gig image</Label>
          <Input
            id="image"
            type="file"
            accept="image/*"
            onChange={handleImageChange}
            disabled={isUploading}
          />
          {isUploading ? (
            <p className="text-sm text-muted-foreground">Uploading image...</p>
          ) : imageUrl ? (
            <p className="text-sm text-green-700">Image uploaded successfully.</p>
          ) : (
            <p className="text-sm text-muted-foreground">Upload one cover image for your gig.</p>
          )}
        </div>
      </div>

      {uploadError ? <p className="text-sm text-destructive">{uploadError}</p> : null}
      {state.error ? <p className="text-sm text-destructive">{state.error}</p> : null}

      <SubmitButton disabled={!imageUrl || isUploading} />
    </form>
  );
}
