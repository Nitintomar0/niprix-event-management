import {
  BarChart3,
  CalendarRange,
  ClipboardCheck,
  Sparkles,
  Ticket,
} from "lucide-react";

const HERO_STRIP_FEATURES = [
  {
    icon: CalendarRange,
    title: "Event Setup",
    subtitle: "Structured in minutes",
  },
  {
    icon: ClipboardCheck,
    title: "Registrations",
    subtitle: "Custom validated fields",
  },
  {
    icon: Ticket,
    title: "Ticketing",
    subtitle: "Categories & capacity",
  },
  {
    icon: Sparkles,
    title: "Engagement",
    subtitle: "Curated event pages",
  },
  {
    icon: BarChart3,
    title: "Analytics",
    subtitle: "Attendance & insights",
  },
] as const;

export function HeroFeatureStrip() {
  return (
    <div className="relative z-10 mt-12 border-t border-[rgba(216,177,105,0.2)] pt-7 sm:mt-14 lg:mt-16">
      <div className="grid grid-cols-2 gap-x-5 gap-y-5 sm:grid-cols-3 lg:grid-cols-5 lg:gap-6">
        {HERO_STRIP_FEATURES.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              data-hero-strip-item=""
              className="group flex items-start gap-3"
            >
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[rgba(216,177,105,0.24)] bg-[#141310]/90 text-[#D9AD5B] transition-colors duration-300 group-hover:border-[#D9AD5B]/60 group-hover:text-[#F1CB7A]">
                <Icon className="h-4 w-4" strokeWidth={1.7} />
              </span>
              <div className="min-w-0">
                <p className="text-[13.5px] font-semibold leading-snug text-[#F7F4ED]">
                  {item.title}
                </p>
                <p className="mt-0.5 text-xs leading-snug text-[#918B80]">
                  {item.subtitle}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
