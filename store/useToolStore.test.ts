import { beforeEach, describe, expect, it } from "vitest";
import { useToolStore } from "@/store/useToolStore";

const initialState = useToolStore.getInitialState();

describe("useToolStore", () => {
  beforeEach(() => {
    useToolStore.setState(initialState, true);
  });

  it("starts on the select tool with the default stroke/fill", () => {
    const state = useToolStore.getState();

    expect(state.activeTool).toBe("select");
    expect(state.strokeColor).toBe("#1e1e1e");
    expect(state.fillColor).toBe("transparent");
    expect(state.strokeWidth).toBe(2);
  });

  it("switches the active tool", () => {
    useToolStore.getState().setActiveTool("rectangle");
    expect(useToolStore.getState().activeTool).toBe("rectangle");

    useToolStore.getState().setActiveTool("select");
    expect(useToolStore.getState().activeTool).toBe("select");
  });

  it("updates style settings independently of the active tool", () => {
    const { setStrokeColor, setFillColor, setStrokeWidth } = useToolStore.getState();

    setStrokeColor("#ef4444");
    setFillColor("#bfdbfe");
    setStrokeWidth(8);

    const state = useToolStore.getState();
    expect(state).toMatchObject({
      activeTool: "select",
      strokeColor: "#ef4444",
      fillColor: "#bfdbfe",
      strokeWidth: 8,
    });
  });

  it("notifies subscribers when the tool changes", () => {
    const seen: string[] = [];
    const unsubscribe = useToolStore.subscribe((state) => seen.push(state.activeTool));

    useToolStore.getState().setActiveTool("pen");
    useToolStore.getState().setActiveTool("text");
    unsubscribe();
    useToolStore.getState().setActiveTool("circle");

    expect(seen).toEqual(["pen", "text"]);
  });
});
