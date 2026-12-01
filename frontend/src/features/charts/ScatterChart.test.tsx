/*
This file tests the scatter chart and the correlation math behind "does this gene help?".
Edit this file when ScatterChart.tsx changes.
Copy a test pattern here when you add another statistics helper.
*/

import "@testing-library/jest-dom/vitest";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { correlation, describeCorrelation } from "./chartMath";
import { ScatterChart } from "./ScatterChart";

describe("correlation", () => {
  it("is 1 for a perfect rising line and -1 for a falling one", () => {
    expect(correlation([1, 2, 3, 4].map((x) => ({ x, y: x * 2 })))).toBeCloseTo(1);
    expect(correlation([1, 2, 3, 4].map((x) => ({ x, y: -x })))).toBeCloseTo(-1);
  });

  it("is 0 when there is no change", () => {
    expect(correlation([1, 2, 3].map((x) => ({ x, y: 5 })))).toBe(0);
    expect(correlation([{ x: 1, y: 1 }])).toBe(0);
  });

  it("explains the strength in words", () => {
    expect(describeCorrelation(0.05)).toBe("no clear link");
    expect(describeCorrelation(0.7)).toContain("more of this trait means more babies");
    expect(describeCorrelation(-0.4)).toContain("less of this trait");
  });
});

describe("ScatterChart", () => {
  it("draws one dot per point and shows r", () => {
    const points = [1, 2, 3, 4, 5].map((x) => ({ x, y: x, color: "#fff" }));
    const { container } = render(<ScatterChart title="Speed vs babies" xLabel="Speed" yLabel="babies" points={points} />);
    expect(container.querySelectorAll("circle")).toHaveLength(5);
    expect(screen.getByText("1.00")).toBeInTheDocument();
  });

  it("waits for data", () => {
    render(<ScatterChart title="Empty" xLabel="x" yLabel="y" points={[]} />);
    expect(screen.getByText(/Waiting for creatures/)).toBeInTheDocument();
  });
});
