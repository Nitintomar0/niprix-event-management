import {
  Activity,
  Calendar,
  Layers,
  ShieldCheck,
  Sparkles,
  Ticket,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { MotionHoverCard } from "@/components/animations/MotionPrimitives";
import { SplitTextReveal } from "@/components/animations/SplitTextReveal";
import { StaggerGroup } from "@/components/animations/StaggerGroup";
import { PRODUCT_FEATURES, WORKFLOW_STEPS } from "@/constants/preview";
import { Container } from "@/components/layout/Container";
import { Section } from "@/components/layout/Section";
import type { FeatureSpec } from "@/types/ui";

const ICON_MAP: Record<
  FeatureSpec["iconName"],
  React.ComponentType<{ className?: string }>
> = {
  calendar: Calendar,
  ticket: Ticket,
  shield: ShieldCheck,
  layers: Layers,
  sparkles: Sparkles,
  activity: Activity,
};

export function FeatureGrid() {
  return (
    <>
      {/* Features Section */}
      <Section
        id="features"
        spacing="md"
        className="border-y border-[var(--border-subtle)] bg-surface-muted/55"
      >
        <Container>
          <div className="mb-12 max-w-2xl">
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.12em] text-cobalt-700">
              Platform Capabilities
            </p>
            <SplitTextReveal
              as="h2"
              variant="words"
              className="text-3xl font-semibold tracking-tight text-ink-900 sm:text-4xl"
            >
              Built for teams who sweat every detail of the guest journey.
            </SplitTextReveal>
            <p className="mt-4 text-base leading-relaxed text-[var(--text-secondary)]">
              From editorial event publishing to disciplined attendee tables,
              every surface is designed to stay legible under live event
              pressure.
            </p>
          </div>

          <StaggerGroup className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {PRODUCT_FEATURES.map((feature) => {
              const Icon = ICON_MAP[feature.iconName];

              return (
                <div key={feature.id} data-stagger-item>
                  <MotionHoverCard className="h-full">
                    <Card className="flex h-full flex-col justify-between border-[var(--border-subtle)] bg-surface transition-shadow duration-200 hover:border-[var(--border-default)] hover:shadow-[var(--shadow-md)]">
                      <CardHeader>
                        <div className="mb-4 flex items-center justify-between gap-2">
                          <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-cobalt-200 bg-cobalt-50 text-cobalt-700">
                            <Icon className="h-4 w-4" />
                          </span>
                          <Badge variant="muted" className="text-[11px]">
                            {feature.category}
                          </Badge>
                        </div>
                        <CardTitle>{feature.title}</CardTitle>
                        <CardDescription className="mt-1.5">
                          {feature.description}
                        </CardDescription>
                      </CardHeader>

                      <CardContent className="pt-2">
                        <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-3.5 text-xs">
                          <span className="text-[var(--text-muted)]">
                            Design standard
                          </span>
                          <span className="font-medium text-ink-900">
                            {feature.metric}
                          </span>
                        </div>
                      </CardContent>
                    </Card>
                  </MotionHoverCard>
                </div>
              );
            })}
          </StaggerGroup>
        </Container>
      </Section>

      {/* Workflow Section */}
      <Section id="workflow" spacing="sm" className="border-b border-[var(--border-subtle)] bg-surface">
        <Container>
          <div className="mb-10 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div className="max-w-xl">
              <p className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-cobalt-700">
                Operational Workflow
              </p>
              <SplitTextReveal
                as="h2"
                variant="lines"
                className="text-2xl font-semibold tracking-tight text-ink-900 sm:text-3xl"
              >
                Three clear stages from program brief to venue doors.
              </SplitTextReveal>
            </div>
            <p className="max-w-sm text-sm text-[var(--text-secondary)]">
              A structured rhythm that keeps event producers, speakers, and
              check-in leads aligned on one source of truth.
            </p>
          </div>

          <StaggerGroup className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {WORKFLOW_STEPS.map((item) => (
              <div
                key={item.step}
                data-stagger-item
                className="flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-ivory-soft p-6"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-display text-2xl font-semibold text-cobalt-600 tabular-nums">
                      {item.step}
                    </span>
                    <span className="text-[11px] font-medium uppercase tracking-[0.1em] text-[var(--text-muted)]">
                      {item.meta}
                    </span>
                  </div>
                  <h3 className="mt-4 font-display text-lg font-semibold text-ink-900">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                    {item.description}
                  </p>
                </div>
              </div>
            ))}
          </StaggerGroup>
        </Container>
      </Section>
    </>
  );
}
