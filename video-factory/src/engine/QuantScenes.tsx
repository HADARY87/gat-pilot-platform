import React from "react";
import { Backdrop, QCtx, QDefs } from "./QuantKit";
import { QUANT_A } from "./QuantA";
import { QUANT_B } from "./QuantB";
import { QUANT_C } from "./QuantC";
import { QUANT_D } from "./QuantD";
// مكتبة مشاهد الكمي: عشرون درسا، كل محطة مشهد مكتوب لها كما كتب نيوتن
const ALL = { ...QUANT_A, ...QUANT_B, ...QUANT_C, ...QUANT_D };
export const QUANT_LESSONS = Object.keys(ALL);
export const QuantScene: React.FC<{ lesson: string; ctx: QCtx; height: number }> = ({ lesson, ctx, height }) => {
  const render = ALL[lesson];
  if (!render) throw new Error(`FACTORY_GATE_ERROR: no bespoke quant scene for ${lesson}`);
  return (
    <svg direction="ltr" viewBox={`0 0 1008 ${height}`} preserveAspectRatio="xMidYMid meet" style={{ width: "100%", height: "100%", direction: "ltr", display: "block" }}>
      <QDefs />
      <g transform={`scale(1 ${height / 620})`}>
        <Backdrop ctx={ctx} />
        {render(ctx)}
      </g>
    </svg>
  );
};
