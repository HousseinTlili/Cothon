import { Variants } from "framer-motion";

export const fadeUp: Variants = {
    hidden: { opacity: 0, y: 14 },
    visible: {
        opacity: 1, y: 0,
        transition: { duration: 0.25, ease: "easeOut" }
    },
};

export const scaleIn: Variants = {
    hidden: { opacity: 0, scale: 0.96 },
    visible: {
        opacity: 1, scale: 1,
        transition: { duration: 0.2, ease: "easeOut" }
    },
};

export const overlayIn: Variants = {
    hidden: { opacity: 0, scale: 0.94, y: -8 },
    visible: {
        opacity: 1, scale: 1, y: 0,
        transition: { duration: 0.2, ease: "easeOut" }
    },
};

export const staggerContainer: Variants = {
    hidden: {},
    visible: { transition: { staggerChildren: 0.06 } },
};

export const listItem: Variants = {
    hidden: { opacity: 0, x: -10 },
    visible: {
        opacity: 1, x: 0,
        transition: { duration: 0.2 }
    },
};

export const moduleTransition: Variants = {
    initial: { opacity: 0, x: 12, filter: "blur(4px)" },
    animate: {
        opacity: 1, x: 0, filter: "blur(0px)",
        transition: { duration: 0.22, ease: [0.25, 1, 0.5, 1] }
    },
    exit: {
        opacity: 0, x: -8, filter: "blur(4px)",
        transition: { duration: 0.15, ease: [0.5, 0, 0.75, 0] }
    },
};

export const moduleTransitionUp: Variants = {
    initial: { opacity: 0, y: 10, filter: "blur(3px)" },
    animate: {
        opacity: 1, y: 0, filter: "blur(0px)",
        transition: { duration: 0.2, ease: [0.25, 1, 0.5, 1] }
    },
    exit: {
        opacity: 0, y: -6, filter: "blur(3px)",
        transition: { duration: 0.13, ease: [0.5, 0, 0.75, 0] }
    },
};
