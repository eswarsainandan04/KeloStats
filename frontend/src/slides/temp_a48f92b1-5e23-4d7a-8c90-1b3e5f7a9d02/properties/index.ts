import { DEFAULT_BORDERS } from "./borders";
import { DEFAULT_CHART } from "./chart";
import { DEFAULT_COLORS } from "./color";
import { DEFAULT_FONTS } from "./font";
import { DEFAULT_MEDIA } from "./media";
import { DEFAULT_PARAGRAPH } from "./paragraph";
import { DEFAULT_TABLE } from "./table";

export {
  DEFAULT_BORDERS,
  DEFAULT_CHART,
  DEFAULT_COLORS,
  DEFAULT_FONTS,
  DEFAULT_MEDIA,
  DEFAULT_PARAGRAPH,
  DEFAULT_TABLE,
};

export const DEFAULT_PROPERTIES = {
  color: DEFAULT_COLORS,
  font: DEFAULT_FONTS,
  paragraph: DEFAULT_PARAGRAPH,
  borders: DEFAULT_BORDERS,
  table: DEFAULT_TABLE,
  chart: DEFAULT_CHART,
  media: DEFAULT_MEDIA,
} as const;

export type DefaultProperties = typeof DEFAULT_PROPERTIES;
