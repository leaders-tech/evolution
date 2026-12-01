/*
This file tests the line chart and the number formatter.
Edit this file when LineChart.tsx changes.
Copy a test pattern here when you add another chart component.
*/

import "@testing-library/jest-dom/vitest";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { formatNumber } from "./chartMath";
import { LineChart } from "./LineChart";

describe("LineChart", () => {
  it("draws one line per series with a legend", () => {
    const { container } = render(
      <LineChart
        title="Population"
        xs={[0, 50, 100]}
        series={[
          { name: "Azure", color: "#0ff", values: [10, 20, 30] },
          { name: "Rose", color: "#f0f", values: [5, null, 8] },
        ]}
      />,
    );
    expect(screen.getByRole("img", { name: "Population" })).toBeInTheDocument();
    expect(container.querySelectorAll("path")).toHaveLength(2);
    expect(screen.getByText("Azure")).toBeInTheDocument();
    expect(screen.getByText("Azure").parentElement).toHaveTextContent("Azure30");
  });

  it("waits when there is not enough data", () => {
    render(<LineChart title="Empty" xs={[0]} series={[{ name: "A", color: "#fff", values: [1] }]} />);
    expect(screen.getByText("Waiting for data...")).toBeInTheDocument();
  });

  it("formats numbers shortly", () => {
    expect(formatNumber(12345)).toBe("12k");
    expect(formatNumber(1500)).toBe("1.5k");
    expect(formatNumber(42)).toBe("42");
    expect(formatNumber(3.14159)).toBe("3.1");
    expect(formatNumber(0.1234)).toBe("0.12");
  });
});
