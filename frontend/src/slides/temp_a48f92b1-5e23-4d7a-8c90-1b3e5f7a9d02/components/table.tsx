"use client";

import React from "react";
import { DEFAULT_FONTS, DEFAULT_PARAGRAPH, DEFAULT_TABLE } from "../properties";

export interface TableColumn {
  key: string;
  label: string;
  align?: "left" | "center" | "right";
  width?: string;
}

export interface TableContent {
  title?: string;
  columns: Array<string | TableColumn>;
  rows: Array<Record<string, any> | Array<string | number | null>>;
  headerVariant?: "dark" | "accent" | "minimal";
  striped?: boolean;
  compact?: boolean;
  caption?: string;
}

export function DataTable({
  title,
  columns = [],
  rows = [],
  headerVariant = DEFAULT_TABLE.headerVariant,
  striped = DEFAULT_TABLE.striped,
  compact = DEFAULT_TABLE.compact,
  caption,
}: TableContent) {
  const normalizedCols: TableColumn[] = columns.map((col) =>
    typeof col === "string"
      ? { key: col, label: col, align: DEFAULT_PARAGRAPH.align }
      : col
  );

  const headerStyle: React.CSSProperties = DEFAULT_TABLE.headers[headerVariant];
  const cellPad = compact ? DEFAULT_TABLE.padding.compact : DEFAULT_TABLE.padding.regular;
  const cellPaddingStyle: React.CSSProperties = {
    paddingLeft: cellPad.x,
    paddingRight: cellPad.x,
    paddingTop: cellPad.y,
    paddingBottom: cellPad.y,
  };
  const bodySize = compact
    ? DEFAULT_TABLE.sizes.bodyCompact
    : DEFAULT_TABLE.sizes.bodyRegular;
  const headerSize = compact
    ? DEFAULT_TABLE.sizes.headerCompact
    : DEFAULT_TABLE.sizes.headerRegular;

  return (
    <div className="w-full h-full flex flex-col text-left overflow-hidden">
      {title && (
        <div className="flex items-center gap-3 mb-4 shrink-0">
          <div
            style={{
              width: DEFAULT_TABLE.titleBarWidth,
              height: DEFAULT_TABLE.titleBarHeight,
              backgroundColor: DEFAULT_TABLE.titleBarColor,
            }}
          />
          <h3
            style={{
              fontSize: DEFAULT_TABLE.sizes.title,
              fontWeight: DEFAULT_FONTS.weights.bold,
              color: DEFAULT_TABLE.rows.primaryCellColor,
            }}
          >
            {title}
          </h3>
        </div>
      )}

      <div
        className="w-full flex-1 overflow-hidden"
        style={{
          border: `${DEFAULT_TABLE.borderWidth}px solid ${DEFAULT_TABLE.borderColor}`,
        }}
      >
        <table className="w-full border-collapse table-auto">
          <thead>
            <tr style={headerStyle}>
              {normalizedCols.map((col, idx) => (
                <th
                  key={`${col.key}-${idx}`}
                  className="uppercase tracking-wider whitespace-nowrap"
                  style={{
                    ...cellPaddingStyle,
                    fontSize: headerSize,
                    fontWeight: DEFAULT_FONTS.weights.bold,
                    textAlign: col.align ?? DEFAULT_PARAGRAPH.align,
                    width: col.width,
                  }}
                >
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {rows.map((row, rIdx) => {
              const isArrayRow = Array.isArray(row);
              return (
                <tr
                  key={rIdx}
                  className="transition-colors"
                  style={{
                    borderBottom: `${DEFAULT_TABLE.borderWidth}px solid ${DEFAULT_TABLE.borderColor}`,
                    backgroundColor:
                      striped && rIdx % 2 === 1
                        ? DEFAULT_TABLE.rows.stripedBg
                        : DEFAULT_TABLE.rows.defaultBg,
                  }}
                >
                  {normalizedCols.map((col, cIdx) => {
                    const cellVal = isArrayRow
                      ? row[cIdx]
                      : (row as Record<string, any>)[col.key];
                    return (
                      <td
                        key={`${rIdx}-${cIdx}`}
                        className="tabular-nums"
                        style={{
                          ...cellPaddingStyle,
                          fontSize: bodySize,
                          textAlign: col.align ?? DEFAULT_PARAGRAPH.align,
                          color:
                            cIdx === 0
                              ? DEFAULT_TABLE.rows.primaryCellColor
                              : DEFAULT_TABLE.rows.secondaryCellColor,
                          fontWeight:
                            cIdx === 0
                              ? DEFAULT_TABLE.rows.primaryCellWeight
                              : DEFAULT_TABLE.rows.secondaryCellWeight,
                        }}
                      >
                        {cellVal !== null && cellVal !== undefined
                          ? String(cellVal)
                          : "—"}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {caption && (
        <p
          className="mt-2.5 shrink-0"
          style={{
            fontSize: DEFAULT_TABLE.sizes.caption,
            color: DEFAULT_TABLE.rows.secondaryCellColor,
          }}
        >
          {caption}
        </p>
      )}
    </div>
  );
}

export default DataTable;
