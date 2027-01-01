import { Link, type LinkProps } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type RouterLinkProps = LinkProps;

export function DetailHeader({
  back,
  eyebrow,
  title,
  meta,
  children,
}: {
  back?: {
    to: RouterLinkProps["to"];
    label: string;
    search?: RouterLinkProps["search"];
    onClick?: () => void;
  };
  eyebrow?: ReactNode;
  title?: ReactNode;
  meta?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="sticky top-0 z-20 border-b border-border/80 bg-bg/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-2xl items-center gap-3 px-3 py-3">
        {back && (
          <Button asChild variant="ghost" size="icon" aria-label={back.label}>
            <Link to={back.to} search={back.search} onClick={back.onClick}>
              <ArrowLeft />
            </Link>
          </Button>
        )}
        <div className="min-w-0 flex-1">
          {children ?? (
            <>
              {eyebrow !== undefined && (
                <p className="truncate text-xs font-medium text-muted">{eyebrow}</p>
              )}
              {title !== undefined && (
                <p className="truncate font-display text-lg font-medium">{title}</p>
              )}
            </>
          )}
        </div>
        {meta !== undefined && (
          <div className="shrink-0 text-xs tabular-nums text-subtle">{meta}</div>
        )}
      </div>
    </header>
  );
}

export function DetailScreen({
  header,
  footer,
  children,
  className,
  contentClassName,
}: {
  header?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
}) {
  return (
    <div className={cn("flex min-h-dvh flex-col bg-bg text-fg", className)}>
      {header}
      <main
        className={cn("mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 py-5", contentClassName)}
      >
        {children}
      </main>
      {footer}
    </div>
  );
}
