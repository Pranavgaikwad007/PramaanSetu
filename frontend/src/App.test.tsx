import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { App } from "./App";

describe("PramaanSetu Application Shell", () => {
  it("renders the landing page hero and brand navigation", async () => {
    render(<App />);
    expect(
      await screen.findByRole(
        "heading",
        { name: "Healthcare built on trust." },
        { timeout: 5000 },
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("Trusted Healthcare")).toBeInTheDocument();
  });
});
