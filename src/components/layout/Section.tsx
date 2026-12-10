import { cn } from "@/lib/utils";

interface SectionProps extends React.HTMLAttributes<HTMLElement> {
  spacing?: "sm" | "md" | "lg";
}

export function Section({
  children,
  className,
  spacing = "md",
  ...props
}: SectionProps) {
  return (
    <section
      className={cn(
        "relative",
        spacing === "sm" && "py-14 sm:py-20",
        spacing === "md" && "py-18 sm:py-24 lg:py-28",
        spacing === "lg" && "py-20 sm:py-28 lg:py-32",
        className
      )}
      {...props}
    >
      {children}
    </section>
  );
}
