import { cn } from "@/lib/utils";

interface ContainerProps extends React.HTMLAttributes<HTMLDivElement> {
  size?: "default" | "narrow" | "wide";
}

export function Container({
  children,
  className,
  size = "default",
  ...props
}: ContainerProps) {
  return (
    <div
      className={cn(
        "mx-auto w-full px-5 sm:px-8",
        size === "narrow" && "max-w-4xl",
        size === "default" && "max-w-[1220px]",
        size === "wide" && "max-w-[1360px]",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}
