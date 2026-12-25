"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type Field = {
  name: string;
  label: string;
  type: "text" | "select";
  placeholder?: string;
  options?: Array<{ value: string; label: string }>;
};

/**
 * List filter bar (docs/07 §2 pattern) — pushes merged query params and
 * resets pagination. Server Components re-fetch with the fresh searchParams.
 */
export function FilterBar({
  basePath,
  fields,
  values,
}: {
  basePath: string;
  fields: Field[];
  values: Record<string, string>;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [local, setLocal] = useState(values);
  const [isPending, startTransition] = useTransition();

  const push = (next: Record<string, string>) => {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(next)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    params.delete("page"); // filters restart at page 1
    const query = params.toString();
    startTransition(() => router.push(query ? `${basePath}?${query}` : basePath));
  };

  const onTextSubmit = (event: FormEvent) => {
    event.preventDefault();
    const next: Record<string, string> = {};
    for (const field of fields)
      if (field.type === "text") next[field.name] = local[field.name] ?? "";
    push(next);
  };

  return (
    <form
      onSubmit={onTextSubmit}
      className="flex flex-wrap items-end gap-3 rounded-lg border bg-card p-3"
      aria-label="Filters"
    >
      {fields.map((field) =>
        field.type === "text" ? (
          <div key={field.name} className="flex min-w-40 flex-1 flex-col gap-1">
            <Label htmlFor={`filter-${field.name}`} className="text-xs text-muted-foreground">
              {field.label}
            </Label>
            <Input
              id={`filter-${field.name}`}
              placeholder={field.placeholder ?? "Search…"}
              defaultValue={local[field.name] ?? ""}
              onChange={(event) =>
                setLocal((prev) => ({ ...prev, [field.name]: event.target.value }))
              }
            />
          </div>
        ) : (
          <div key={field.name} className="flex min-w-36 flex-col gap-1">
            <Label className="text-xs text-muted-foreground">{field.label}</Label>
            <Select
              value={local[field.name] || "__all__"}
              onValueChange={(value) => {
                const next = value === "__all__" ? "" : value;
                setLocal((prev) => ({ ...prev, [field.name]: next }));
                push({ [field.name]: next });
              }}
            >
              <SelectTrigger className="w-full" aria-label={field.label}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">All</SelectItem>
                {field.options?.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ),
      )}

      <Button type="submit" variant="outline" size="sm" disabled={isPending}>
        <Search className="mr-1 size-4" /> Apply
      </Button>
      <span className="sr-only" aria-live="polite">
        {isPending ? "Loading results" : ""}
      </span>
    </form>
  );
}
