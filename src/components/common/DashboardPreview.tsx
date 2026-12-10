import Link from "next/link";
import { ArrowRight, CalendarRange, MapPin, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ScrollReveal } from "@/components/animations/ScrollReveal";
import { SplitTextReveal } from "@/components/animations/SplitTextReveal";
import {
  DASHBOARD_PREVIEW_EVENTS,
  DASHBOARD_PREVIEW_METRICS,
} from "@/constants/preview";
import { Container } from "@/components/layout/Container";
import { Section } from "@/components/layout/Section";
import { cn } from "@/lib/utils";

const STATUS_BADGE_MAP = {
  Active: "blue",
  Upcoming: "muted",
} as const;

export function DashboardPreview() {
  return (
    <Section id="product-preview" spacing="md">
      <Container>
        <div className="mb-10 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.12em] text-cobalt-700">
              Organizer Workspace
            </p>
            <SplitTextReveal
              as="h2"
              variant="lines"
              className="text-3xl font-semibold tracking-tight text-ink-900 sm:text-4xl"
            >
              One calm workspace for programs, attendees, and capacity.
            </SplitTextReveal>
          </div>
          <div className="flex flex-col items-start gap-3 md:items-end">
            <p className="max-w-sm text-sm leading-relaxed text-[var(--text-secondary)] md:text-right">
              Built for organizers who need immediate clarity across active
              registrations and multi-track schedules.
            </p>
            <Button variant="outline" size="sm" asChild>
              <Link href="/dashboard">
                Open Live Workspace
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
        </div>

        <ScrollReveal direction="up" distance={28}>
          <Card className="overflow-hidden border-[var(--border-default)] bg-surface shadow-[var(--shadow-lg)]">
            {/* Top Workspace Chrome */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-ink-950 px-5 py-3.5 text-white sm:px-7">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5" aria-hidden="true">
                  <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
                  <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
                  <span className="h-2.5 w-2.5 rounded-full bg-coral-500" />
                </div>
                <span className="text-xs font-medium text-ivory/80">
                  niprix.app / dashboard — Northstar Forum Group
                </span>
              </div>
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-medium text-ivory transition-colors hover:bg-white/15"
              >
                Enter Dashboard
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>

            {/* Metric Ledger */}
            <div className="grid grid-cols-1 divide-y divide-[var(--border-subtle)] border-b border-[var(--border-subtle)] bg-surface-muted/45 md:grid-cols-3 md:divide-x md:divide-y-0">
              {DASHBOARD_PREVIEW_METRICS.map((metric) => (
                <div key={metric.label} className="p-5 sm:p-6">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[var(--text-muted)]">
                      {metric.label}
                    </span>
                    <span
                      className={cn(
                        "h-2 w-2 rounded-full",
                        metric.tone === "cobalt" && "bg-cobalt-600",
                        metric.tone === "ink" && "bg-ink-900",
                        metric.tone === "coral" && "bg-coral-500"
                      )}
                    />
                  </div>
                  <div className="mt-2.5 flex items-baseline justify-between gap-3">
                    <span className="font-display text-2xl font-semibold tracking-tight text-ink-900 tabular-nums sm:text-3xl">
                      {metric.value}
                    </span>
                    <span className="text-xs font-medium text-[var(--text-secondary)]">
                      {metric.delta}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Event Roster Preview */}
            <div className="p-5 sm:p-7">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CalendarRange className="h-4 w-4 text-cobalt-600" />
                  <h3 className="font-display text-sm font-semibold text-ink-900">
                    Active &amp; Upcoming Program Slate
                  </h3>
                </div>
                <Link
                  href="/dashboard/events"
                  className="text-xs font-medium text-cobalt-700 hover:underline"
                >
                  View all events →
                </Link>
              </div>

              <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-surface">
                {DASHBOARD_PREVIEW_EVENTS.map((eventItem) => {
                  const pct = Math.round(
                    (eventItem.capacityUsed / eventItem.capacityTotal) * 100
                  );

                  return (
                    <div
                      key={eventItem.id}
                      className="grid grid-cols-1 items-center gap-4 p-4 transition-colors hover:bg-surface-muted/40 sm:px-5 lg:grid-cols-12"
                    >
                      <div className="lg:col-span-5">
                        <p className="font-display text-sm font-semibold text-ink-900">
                          {eventItem.name}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-muted)]">
                          <span>{eventItem.dateLabel}</span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3 w-3" />
                            {eventItem.venue}
                          </span>
                        </div>
                      </div>

                      <div className="lg:col-span-4">
                        <div className="mb-1.5 flex items-center justify-between text-xs">
                          <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
                            <Users className="h-3.5 w-3.5 text-cobalt-600" />
                            Allocation
                          </span>
                          <span className="font-medium text-ink-900 tabular-nums">
                            {eventItem.capacityUsed.toLocaleString()} /{" "}
                            {eventItem.capacityTotal.toLocaleString()} ({pct}%)
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
                          <div
                            className={cn(
                              "h-full rounded-full transition-all",
                              pct >= 90 ? "bg-coral-500" : "bg-cobalt-600"
                            )}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between lg:col-span-3 lg:justify-end">
                        <Badge variant={STATUS_BADGE_MAP[eventItem.status as keyof typeof STATUS_BADGE_MAP] ?? "blue"}>
                          {eventItem.status}
                        </Badge>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </Card>
        </ScrollReveal>
      </Container>
    </Section>
  );
}
