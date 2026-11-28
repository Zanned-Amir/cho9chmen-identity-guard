export type NumericTimestamped = {
  id: number;
  created_at: string;
  updated_at: string;
};

export type NumericSoftDelete = NumericTimestamped & {
  deleted_at: string | null;
};

export const LINK_TYPES = {
  INTERNAL: "internal",
  EXTERNAL: "external",
  NONE: "none",
} as const;

export type LinkType = (typeof LINK_TYPES)[keyof typeof LINK_TYPES];
