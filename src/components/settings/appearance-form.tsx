"use client";

import { Check, Monitor, Moon, Sun } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useTheme } from "next-themes";

import { useMounted } from "@/hooks/use-mounted";
import { cn } from "@/lib/utils";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

type ThemeOption = {
  value: "light" | "dark" | "system";
  label: string;
  icon: LucideIcon;
};

const THEME_OPTIONS: ThemeOption[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

export function AppearanceForm() {
  const { theme, setTheme } = useTheme();
  const mounted = useMounted();

  return (
    <Card>
      <CardHeader>
        <CardTitle>Appearance</CardTitle>
        <CardDescription>
          Customize how Acme looks on this device. Choose a theme or match your
          system.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {mounted ? (
          <fieldset>
            <legend className="sr-only">Theme</legend>
            <div
              role="radiogroup"
              aria-label="Theme"
              className="grid gap-3 sm:grid-cols-3"
            >
              {THEME_OPTIONS.map((option) => {
                const Icon = option.icon;
                const selected = theme === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setTheme(option.value)}
                    className={cn(
                      "group relative flex flex-col items-start gap-3 rounded-xl border bg-card p-4 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      selected
                        ? "border-primary ring-1 ring-primary"
                        : "border-border hover:border-foreground/20 hover:bg-muted/40",
                    )}
                  >
                    <span className="flex w-full items-center justify-between">
                      <Icon
                        className="size-5 text-muted-foreground"
                        aria-hidden="true"
                      />
                      {selected ? (
                        <Check
                          className="size-4 text-primary"
                          aria-hidden="true"
                        />
                      ) : null}
                    </span>
                    <span className="text-sm font-medium text-foreground">
                      {option.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>
        ) : (
          <div className="grid gap-3 sm:grid-cols-3">
            {THEME_OPTIONS.map((option) => (
              <Skeleton key={option.value} className="h-24 w-full rounded-xl" />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
