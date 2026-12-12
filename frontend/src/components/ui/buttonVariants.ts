import { cva } from "class-variance-authority";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 font-medium transition-all duration-150 cursor-pointer disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-royal",
  {
    variants: {
      variant: {
        primary: "rounded-full bg-navy text-white hover:bg-navy/90 shadow-sm",
        royal: "rounded-full bg-royal text-white hover:bg-royal/90 shadow-sm",
        teal: "rounded-full bg-teal text-white hover:bg-teal/90 shadow-sm",
        outline:
          "rounded-full border border-navy/15 bg-white text-navy hover:bg-periwinkle/20",
        soft: "rounded-full bg-periwinkle/35 text-navy hover:bg-periwinkle/55",
        ghost: "rounded-xl text-navy/80 hover:bg-periwinkle/25 hover:text-navy",
        danger: "rounded-full bg-red-700 text-white hover:bg-red-800 shadow-sm",
      },
      size: {
        sm: "h-9 px-4 text-xs",
        md: "h-10 px-5 text-sm",
        lg: "h-12 px-7 text-sm font-semibold",
        icon: "h-10 w-10 rounded-full p-0",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  },
);
