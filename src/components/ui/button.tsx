import { forwardRef, type ButtonHTMLAttributes } from "react";
import Link from "next/link";
import { cn } from "@/lib/cn";
import { Spinner } from "./spinner";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "outline";
type Size = "sm" | "md" | "lg" | "icon";

const base = "inline-flex shrink-0 items-center whitespace-nowrap justify-center gap-2 rounded-xl font-semibold transition-[transform,box-shadow,background-color,color] duration-100 disabled:opacity-50 disabled:pointer-events-none select-none";
const variants: Record<Variant, string> = {
  primary: "bg-primary text-white hover:bg-primary-hover shadow-[0_3px_0_var(--color-primary-strong)] active:translate-y-[2px] active:shadow-[0_1px_0_var(--color-primary-strong)]",
  secondary: "border border-line-strong bg-surface text-ink shadow-[0_2px_0_var(--color-line-strong)] hover:bg-surface-2 active:translate-y-[2px] active:shadow-none",
  outline: "border border-line-strong text-ink hover:bg-ink/5",
  ghost: "text-muted hover:text-ink hover:bg-ink/5",
  danger: "bg-ukred text-white shadow-[0_3px_0_#8f1422] hover:bg-[#bd2333] active:translate-y-[2px] active:shadow-[0_1px_0_#8f1422]",
};
const sizes: Record<Size, string> = {
  sm: "h-9 px-3 text-sm",
  md: "h-11 px-5 text-[0.95rem]",
  lg: "h-13 px-7 text-base",
  icon: "h-10 w-10",
};

export function buttonClass(variant: Variant = "primary", size: Size = "md", className?: string) {
  return cn(base, variants[variant], sizes[size], className);
}

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size; loading?: boolean };

export const Button = forwardRef<HTMLButtonElement, Props>(function Button(
  { variant = "primary", size = "md", loading, className, children, disabled, ...rest },
  ref,
) {
  return (
    <button ref={ref} className={buttonClass(variant, size, className)} disabled={disabled || loading} aria-busy={loading || undefined} {...rest}>
      {loading && <Spinner className="h-4 w-4" />}
      {children}
    </button>
  );
});

export function ButtonLink({ href, variant = "primary", size = "md", className, children, ...rest }: { href: string; variant?: Variant; size?: Size; className?: string; children: React.ReactNode } & Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "href">) {
  return (
    <Link href={href} className={buttonClass(variant, size, className)} {...rest}>
      {children}
    </Link>
  );
}
