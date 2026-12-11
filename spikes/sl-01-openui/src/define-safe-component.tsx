// Spike candidate for question 6 (note question 8): one shared wrapper around defineComponent.
// packages/genui (SL-26) can copy this idea. It is not production code.
//
// The wrapper does two things for every component:
// 1. It validates the props again with the full Zod schema (safeParse) before the render.
//    The OpenUI parser ignores "pattern" and "maxLength" (limit L1). Zod does not.
//    On failure the wrapper renders nothing and reports the issue.
// 2. It appends the Zod .describe() text of each prop to the component description.
//    OpenUI 1.3.0 drops .describe() texts from the prompt. This puts them back.
//
// safeHref stays in the component: only the component knows which prop is a link target.
import { defineComponent, type ComponentRenderProps } from "@openuidev/react-lang";
import type { ReactNode } from "react";
import { z } from "zod";

export interface PropIssue {
  component: string;
  issues: string[];
}

/** Collects the props that the wrapper rejected. The spike checks read it. */
export const rejectedProps: PropIssue[] = [];

/** Builds "uri: Asset URI ...; title: ..." from the .describe() text of each prop. */
export function describeProps(schema: z.ZodObject): string {
  const parts: string[] = [];
  for (const [key, field] of Object.entries(schema.shape)) {
    const text = (field as z.ZodType).description;
    if (text) parts.push(`${key}: ${text}`);
  }
  return parts.join(" ");
}

export function defineSafeComponent<T extends z.ZodObject>(config: {
  name: string;
  description: string;
  props: T;
  /** Fields that hold child components (Child.ref). Zod cannot parse them again. */
  childFields?: (keyof z.infer<T> & string)[];
  render: (props: z.infer<T>, renderNode: (value: unknown) => ReactNode) => ReactNode;
}) {
  const omit = Object.fromEntries((config.childFields ?? []).map((k) => [k, true as const]));
  const strict = config.childFields?.length ? config.props.omit(omit as never) : config.props;
  const propText = describeProps(config.props);
  return defineComponent({
    name: config.name,
    description: propText ? `${config.description} Props: ${propText}` : config.description,
    props: config.props,
    component: ({ props, renderNode }: ComponentRenderProps<z.infer<T>>) => {
      const result = strict.safeParse(props);
      if (!result.success) {
        rejectedProps.push({
          component: config.name,
          issues: result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`),
        });
        return null;
      }
      return config.render({ ...props, ...(result.data as object) } as z.infer<T>, renderNode);
    },
  });
}
