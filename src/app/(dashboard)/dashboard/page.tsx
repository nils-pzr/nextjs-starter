import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, FolderOpen, Sparkles, Users, Zap } from "lucide-react";

import { requireSession } from "@/lib/auth/server-session";
import { getUserPlan } from "@/lib/billing/gating";
import { getSubscriptionForUser } from "@/lib/billing/subscription";
import { PLANS } from "@/lib/billing/plans";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = {
  title: "Dashboard",
};

/** Format a usage limit for display (`Infinity` → "Unlimited"). */
function formatLimit(value: number): string {
  if (!Number.isFinite(value)) {
    return "Unlimited";
  }
  return value.toLocaleString("en-US");
}

function firstName(name: string): string {
  const first = name.trim().split(/\s+/)[0];
  return first || "there";
}

export default async function DashboardPage() {
  const session = await requireSession();
  const [planId, subscription] = await Promise.all([
    getUserPlan(session.user.id),
    getSubscriptionForUser(session.user.id),
  ]);

  const plan = PLANS[planId];
  const isPaid = planId !== "free";

  const stats = [
    {
      label: "Projects",
      value: "0",
      sublabel: `of ${formatLimit(plan.limits.projects)}`,
      icon: FolderOpen,
    },
    {
      label: "Team members",
      value: "1",
      sublabel: `of ${formatLimit(plan.limits.seats)}`,
      icon: Users,
    },
    {
      label: "API requests",
      value: "0",
      sublabel: `of ${formatLimit(plan.limits.apiRequestsPerMonth)} / mo`,
      icon: Zap,
    },
  ];

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title={`Welcome back, ${firstName(session.user.name)}`}
        description="Here's a snapshot of your workspace. Create your first project to get going."
        actions={
          <Button asChild>
            <Link href="/billing">
              {isPaid ? "Manage plan" : "Upgrade"}
              <ArrowUpRight aria-hidden="true" />
            </Link>
          </Button>
        }
      />

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <div className="grid gap-1">
            <CardTitle className="flex items-center gap-2">
              Current plan
              <Badge variant={isPaid ? "default" : "secondary"}>
                {plan.name}
              </Badge>
            </CardTitle>
            <CardDescription>
              {subscription?.cancelAtPeriodEnd
                ? `Your plan ends on ${subscription.currentPeriodEnd.toLocaleDateString(
                    "en-US",
                    { dateStyle: "medium" },
                  )}.`
                : plan.description}
            </CardDescription>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href="/billing">Manage</Link>
          </Button>
        </CardHeader>
      </Card>

      <section aria-labelledby="usage-heading" className="flex flex-col gap-4">
        <h2 id="usage-heading" className="sr-only">
          Usage
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {stats.map((stat) => {
            const Icon = stat.icon;
            return (
              <Card key={stat.label} size="sm">
                <CardHeader>
                  <CardDescription className="flex items-center gap-2">
                    <Icon
                      className="size-4 text-muted-foreground"
                      aria-hidden="true"
                    />
                    {stat.label}
                  </CardDescription>
                  <CardTitle className="text-2xl font-semibold">
                    {stat.value}
                    <span className="ml-1.5 text-sm font-normal text-muted-foreground">
                      {stat.sublabel}
                    </span>
                  </CardTitle>
                </CardHeader>
              </Card>
            );
          })}
        </div>
      </section>

      <section
        aria-labelledby="projects-heading"
        className="flex flex-col gap-4"
      >
        <h2
          id="projects-heading"
          className="font-heading text-base font-medium text-foreground"
        >
          Projects
        </h2>
        <EmptyState
          icon={Sparkles}
          title="No projects yet"
          description="Projects are where your work lives. Create your first one to start building."
          action={<Button size="sm">Create project</Button>}
        />
      </section>
    </div>
  );
}
