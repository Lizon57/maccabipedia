import { cx } from "@/lib/cx";
import styles from "./pill.module.css";

export type PillTone = "accent" | "accent-framed" | "white" | "ghost" | "tint" | "navy";

/** The class of a pill button: a link or a `<button>`. A page sets what differs (padding, gap,
 * weight, wrap, display) through the `--pill-*` properties of its own class, never by overriding
 * a property (see the CSS). */
export const pill = (tone: PillTone): string => cx(styles.pill, styles[tone]);
