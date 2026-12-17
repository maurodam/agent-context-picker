// Adapted from shadcn/ui Button (MIT), with compact panel variants.
import type { ComponentProps } from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { motion } from "motion/react";
const variants = cva(
  "inline-flex items-center justify-center gap-2 rounded-md font-medium disabled:opacity-40 disabled:pointer-events-none transition-colors",
  {
    variants: {
      variant: {
        default: "bg-blue-600 hover:bg-blue-700 text-white",
        outline: "border hover:bg-[var(--soft)]",
        ghost: "hover:bg-[var(--soft)]",
      },
      size: { default: "h-9 px-3", icon: "size-8 shrink-0" },
    },
    defaultVariants: { variant: "ghost", size: "icon" },
  },
);
export function Button({
  className,
  variant,
  size,
  asChild,
  ...props
}: ComponentProps<typeof motion.button> &
  VariantProps<typeof variants> & { asChild?: boolean }) {
  const Comp = asChild ? motion.create(Slot) : motion.button;
  return (
    <Comp
      whileTap={{ scale: 0.96 }}
      data-slot="button"
      className={variants({ variant, size, className })}
      {...props}
    />
  );
}
