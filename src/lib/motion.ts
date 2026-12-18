import type { Transition, Variants } from "framer-motion";

export const APPLE_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const APPLE_SPRING: Transition = {
  type: "spring",
  stiffness: 430,
  damping: 34,
  mass: 0.82,
};

export const APPLE_SPRING_GENTLE: Transition = {
  type: "spring",
  stiffness: 290,
  damping: 30,
  mass: 0.92,
};

export const APPLE_SPRING_BOUNCY: Transition = {
  type: "spring",
  stiffness: 520,
  damping: 26,
  mass: 0.72,
};

export const APPLE_SHEET_SPRING: Transition = {
  type: "spring",
  stiffness: 310,
  damping: 32,
  mass: 0.95,
};

export const PAGE_VARIANTS: Variants = {
  initial: {
    opacity: 0,
    y: 12,
    scale: 0.988,
    filter: "blur(6px)",
  },
  animate: {
    opacity: 1,
    y: 0,
    scale: 1,
    filter: "blur(0px)",
    transition: {
      duration: 0.36,
      ease: APPLE_EASE,
    },
  },
  exit: {
    opacity: 0,
    y: -8,
    scale: 0.992,
    filter: "blur(4px)",
    transition: {
      duration: 0.2,
      ease: APPLE_EASE,
    },
  },
};

export const STAGGER_CONTAINER: Variants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.038,
      delayChildren: 0.02,
    },
  },
};

export const STAGGER_ITEM: Variants = {
  hidden: { opacity: 0, y: 12, scale: 0.975 },
  show: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: APPLE_SPRING_GENTLE,
  },
};
