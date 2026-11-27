import type { ComponentType } from "react";
import { DerivativeCurveLab } from "./derivative-curve";
import { DerivativeTangentLab } from "./derivative-tangent";
import { FtcAreaFnLab } from "./ftc-bridge";
import { GradientContourFieldLab } from "./gradient-contour-field";
import { GradientDescentLab } from "./gradient-descent";
import { GradientDirectionalLab } from "./gradient-directional";
import { GradientPartialPlaneLab } from "./gradient-partial-plane";
import { NonDifferentiableLab } from "./non-differentiable";
import { RiemannIntegralLab } from "./riemann-integral";

export interface MathLabEntry {
  id: string;
  defaultHeading: string;
  Component: ComponentType<{ heading: string }>;
}

const MATH_LABS: ReadonlyMap<string, MathLabEntry> = new Map<string, MathLabEntry>([
  [
    "derivative-tangent",
    {
      id: "derivative-tangent",
      defaultHeading: "割线塌缩为切线与局部放大镜",
      Component: DerivativeTangentLab,
    },
  ],
  [
    "non-differentiable",
    {
      id: "non-differentiable",
      defaultHeading: "四类不可导情形：左右割线与局部放大镜",
      Component: NonDifferentiableLab,
    },
  ],
  [
    "derivative-curve",
    {
      id: "derivative-curve",
      defaultHeading: "原函数 $f(x)$ 与导函数 $f'(x)$ 上下联动",
      Component: DerivativeCurveLab,
    },
  ],
  [
    "riemann-integral",
    {
      id: "riemann-integral",
      defaultHeading: "黎曼和细分逼近与有向面积",
      Component: RiemannIntegralLab,
    },
  ],
  [
    "ftc-area-fn",
    {
      id: "ftc-area-fn",
      defaultHeading: "面积变成函数：$A(x) = \\int_0^x f(t)\\,dt$",
      Component: FtcAreaFnLab,
    },
  ],
  [
    "gradient-partial-plane",
    {
      id: "gradient-partial-plane",
      defaultHeading: "山坡曲面、偏导切片与局部切平面",
      Component: GradientPartialPlaneLab,
    },
  ],
  [
    "gradient-directional",
    {
      id: "gradient-directional",
      defaultHeading: "方向导数与内积投影：为什么梯度是最陡方向",
      Component: GradientDirectionalLab,
    },
  ],
  [
    "gradient-contour-field",
    {
      id: "gradient-contour-field",
      defaultHeading: "等高线地图、梯度场与三类临界点",
      Component: GradientContourFieldLab,
    },
  ],
  [
    "gradient-descent",
    {
      id: "gradient-descent",
      defaultHeading: "梯度下降实验室：负梯度、学习率与山谷震荡",
      Component: GradientDescentLab,
    },
  ],
]);

export function getMathLabMeta(id: string): MathLabEntry | null {
  return MATH_LABS.get(id) ?? null;
}

export function listMathLabIds(): string[] {
  return Array.from(MATH_LABS.keys());
}
