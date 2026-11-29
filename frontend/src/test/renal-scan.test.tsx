import { fireEvent, render, screen, act } from "@testing-library/react";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { RenalScanPage } from "@/routes/index";

// Mock canvas getContext in JSDOM
beforeEach(() => {
  HTMLCanvasElement.prototype.getContext = vi.fn().mockReturnValue({
    clearRect: vi.fn(),
    fillRect: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    createRadialGradient: vi.fn().mockReturnValue({
      addColorStop: vi.fn(),
    }),
    beginPath: vi.fn(),
    ellipse: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    drawImage: vi.fn(),
  }) as any;
});

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe("RenalScanPage", () => {
  it("renders the exact initial page layout and text", () => {
    render(<RenalScanPage />);

    expect(screen.getByText("RenalScan")).toBeInTheDocument();
    expect(screen.getByText("Kidney CT analysis")).toBeInTheDocument();
    expect(
      screen.getByText("Upload a CT slice. Get a prediction in seconds."),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "The model checks for normal tissue, cysts, stones and tumors, shows where it looked, and compares itself against other models.",
      ),
    ).toBeInTheDocument();

    // Upload section
    expect(screen.getByText("1. Upload scan")).toBeInTheDocument();
    expect(screen.getByText("Load CT study into viewer")).toBeInTheDocument();
    expect(
      screen.getByText("or click to browse · PNG, JPG, DICOM slice"),
    ).toBeInTheDocument();
    expect(screen.getByText("Try a sample scan")).toBeInTheDocument();

    // Idle section
    expect(
      screen.getByText("Your prediction will appear here after the scan is analyzed."),
    ).toBeInTheDocument();

    // Model comparison section
    expect(screen.getByText("Model comparison")).toBeInTheDocument();
    expect(screen.getByText("Accuracy")).toBeInTheDocument();
    expect(screen.getByText("F1-score")).toBeInTheDocument();
  });

  it("completes sample scan workflow with 4-step progress and prediction results", async () => {
    vi.useFakeTimers();
    render(<RenalScanPage />);

    const sampleBtn = screen.getByText("Try a sample scan");
    fireEvent.click(sampleBtn);

    // Drop zone should be hidden, viewer shown
    const hudAnon = screen.getByText(/ANON-0427/);
    expect(hudAnon).toBeInTheDocument();
    expect(screen.getByText(/RenalScan Viewer/)).toBeInTheDocument();

    // Step 0 is active
    expect(screen.getByText("Clean and resize image")).toHaveClass("on");

    // Advance 900ms -> Step 1 active, Step 0 done
    await act(async () => {
      vi.advanceTimersByTime(900);
    });
    expect(screen.getByText("Clean and resize image")).toHaveClass("done");
    expect(screen.getByText("Find both kidneys")).toHaveClass("on");

    // Advance 900ms -> Step 2 active, Step 1 done
    await act(async () => {
      vi.advanceTimersByTime(900);
    });
    expect(screen.getByText("Find both kidneys")).toHaveClass("done");
    expect(screen.getByText("Classify tissue")).toHaveClass("on");

    // Advance 900ms -> Step 3 active, Step 2 done
    await act(async () => {
      vi.advanceTimersByTime(900);
    });
    expect(screen.getByText("Classify tissue")).toHaveClass("done");
    expect(screen.getByText("Build explanation map")).toHaveClass("on");

    // Advance 900ms -> All 4 steps done, results appear
    await act(async () => {
      vi.advanceTimersByTime(900);
    });
    expect(screen.getByText("Build explanation map")).toHaveClass("done");

    // Prediction card is now visible
    expect(screen.getByText("2. Prediction")).toBeInTheDocument();
    expect(screen.getByText("Stone", { selector: "#vname" })).toBeInTheDocument();
    expect(
      screen.getByText("A bright, dense spot consistent with a kidney stone was detected."),
    ).toBeInTheDocument();

    // Probability bars
    expect(screen.getAllByText("Normal")[0]).toBeInTheDocument();
    expect(screen.getAllByText("Cyst")[0]).toBeInTheDocument();
    expect(screen.getAllByText("Tumor")[0]).toBeInTheDocument();

    // Heatmap button enabled
    const heatBtn = screen.getByRole("button", { name: "Show where the model looked" });
    expect(heatBtn).not.toBeDisabled();

    // Toggle heatmap
    fireEvent.click(heatBtn);
    expect(screen.getByText("Hide explanation map")).toBeInTheDocument();

    // Toggle marker
    const markerBtn = screen.getByRole("button", { name: "Hide infected-area marker" });
    fireEvent.click(markerBtn);
    expect(screen.getByText("Show infected-area marker")).toBeInTheDocument();

    // New scan resets to upload view
    const againBtn = screen.getByText("New scan");
    fireEvent.click(againBtn);
    expect(screen.getByText("Load CT study into viewer")).toBeInTheDocument();
  });
});
