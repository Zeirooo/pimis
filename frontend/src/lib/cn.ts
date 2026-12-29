import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

const merge = extendTailwindMerge<"type-style">({
  extend: {
    classGroups: {
      "type-style": [
        {
          type: ["display", "h1", "h2", "h3", "number", "body", "small", "label", "sku"],
        },
      ],
    },
  },
});

export const cn = (...inputs: ClassValue[]) => merge(clsx(inputs));
