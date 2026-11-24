import { describe, it, expect } from "vitest";
import "@testing-library/jest-dom/vitest";
import { render, screen } from "@testing-library/react";
import { Skeleton, SkeletonText, SkeletonCard } from "@/components/ui/skeleton";

describe("Skeleton", () => {
  it("renders a skeleton with default height", () => {
    render(<Skeleton />);
    const el = screen.getByRole("presentation");
    expect(el).toBeInTheDocument();
    expect(el.className).toContain("animate-pulse");
  });

  it("renders skeleton text lines", () => {
    render(<SkeletonText lines={3} />);
    expect(screen.getAllByRole("presentation")).toHaveLength(3);
  });

  it("renders skeleton card", () => {
    render(<SkeletonCard />);
    expect(screen.getAllByRole("presentation").length).toBeGreaterThan(0);
  });
});
