import type { ComponentPropsWithoutRef, ElementType } from 'react';
import { cx } from '../../lib/cx';
import styles from './Text.module.css';

export type TextVariant = 'largeTitle' | 'title' | 'title2' | 'headline' | 'body' | 'callout' | 'caption';
export type TextTone = 'primary' | 'secondary' | 'tertiary' | 'accent' | 'danger';

const defaultElement: Record<TextVariant, ElementType> = {
  largeTitle: 'h1',
  title: 'h1',
  title2: 'h2',
  headline: 'h3',
  body: 'p',
  callout: 'p',
  caption: 'span',
};

export type TextProps<E extends ElementType = 'p'> = {
  as?: E;
  variant?: TextVariant;
  tone?: TextTone;
} & Omit<ComponentPropsWithoutRef<E>, 'as'>;

/** Typography from the scale. Picks a semantic element per variant, overridable with `as`. */
export function Text<E extends ElementType = 'p'>({
  as,
  variant = 'body',
  tone = 'primary',
  className,
  ...props
}: TextProps<E>) {
  const Component = as ?? defaultElement[variant];
  return <Component className={cx(styles.text, styles[variant], styles[tone], className)} {...props} />;
}
