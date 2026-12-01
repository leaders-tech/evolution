/*
This file tests the world events list.
Edit this file when EventsPanel.tsx changes.
Copy a test pattern here when you add another simple list component.
*/

import "@testing-library/jest-dom/vitest";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { EventsPanel } from "./EventsPanel";

describe("EventsPanel", () => {
  it("shows newest events first", () => {
    render(
      <EventsPanel
        events={[
          { tick: 100, kind: "build", text: "Azure built Nest level 2." },
          { tick: 300, kind: "war", text: "Azure and Rose are now at war." },
        ]}
      />,
    );
    const items = screen.getAllByRole("listitem");
    expect(items[0]).toHaveTextContent("Azure and Rose are now at war.");
    expect(items[1]).toHaveTextContent("Azure built Nest level 2.");
  });

  it("explains an empty list", () => {
    render(<EventsPanel events={[]} />);
    expect(screen.getByText(/Nothing happened yet/)).toBeInTheDocument();
  });
});
