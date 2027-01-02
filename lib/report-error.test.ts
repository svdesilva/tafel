import { describe, expect, it, vi } from "vitest";
import {
  classifyLiveblocksError,
  createBeaconSink,
  createErrorReporter,
  normalizeError,
  type ErrorReport,
} from "@/lib/report-error";

describe("normalizeError", () => {
  it("keeps name, message and stack from Error instances", () => {
    const error = new TypeError("boom");
    expect(normalizeError(error)).toEqual({
      name: "TypeError",
      message: "boom",
      stack: error.stack,
    });
  });

  it("wraps strings, message-bearing objects and primitives", () => {
    expect(normalizeError("plain")).toEqual({ name: "Error", message: "plain" });
    expect(normalizeError({ message: 42 })).toEqual({ name: "Error", message: "42" });
    expect(normalizeError(undefined)).toEqual({ name: "Error", message: "undefined" });
    expect(normalizeError(null)).toEqual({ name: "Error", message: "null" });
  });
});

describe("createErrorReporter", () => {
  it("builds a structured report and fans it out to every sink", () => {
    const a = vi.fn();
    const b = vi.fn();
    const reporter = createErrorReporter({
      sinks: [a, b],
      now: () => 1_700_000_000_000,
      getUrl: () => "https://example.test/board/abc",
    });

    const report = reporter.report("room-join", new Error("refused"), { roomId: "abc" });

    const expected: ErrorReport = {
      kind: "room-join",
      name: "Error",
      message: "refused",
      stack: expect.any(String),
      context: { roomId: "abc" },
      url: "https://example.test/board/abc",
      timestamp: 1_700_000_000_000,
    };
    expect(report).toEqual(expected);
    expect(a).toHaveBeenCalledWith(report);
    expect(b).toHaveBeenCalledWith(report);
  });

  it("defaults context to an empty object", () => {
    const reporter = createErrorReporter({ sinks: [], getUrl: () => null });
    expect(reporter.report("auth", "nope").context).toEqual({});
  });

  it("keeps delivering to later sinks when an earlier one throws", () => {
    const broken = vi.fn(() => {
      throw new Error("sink exploded");
    });
    const healthy = vi.fn();
    const reporter = createErrorReporter({ sinks: [broken, healthy], getUrl: () => null });

    expect(() => reporter.report("sync", new Error("x"))).not.toThrow();
    expect(healthy).toHaveBeenCalledTimes(1);
  });
});

describe("createBeaconSink", () => {
  const report: ErrorReport = {
    kind: "auth",
    name: "Error",
    message: "401",
    context: {},
    url: null,
    timestamp: 0,
  };

  it("prefers navigator.sendBeacon and skips fetch when it succeeds", () => {
    const sendBeacon = vi.fn(() => true);
    const fetch = vi.fn(() => Promise.resolve());

    createBeaconSink("https://ingest.test/errors", { sendBeacon, fetch })(report);

    expect(sendBeacon).toHaveBeenCalledWith("https://ingest.test/errors", JSON.stringify(report));
    expect(fetch).not.toHaveBeenCalled();
  });

  it("falls back to a keep-alive POST when the beacon is rejected or missing", () => {
    const fetch = vi.fn(() => Promise.resolve());

    createBeaconSink("https://ingest.test/errors", { sendBeacon: () => false, fetch })(report);
    createBeaconSink("https://ingest.test/errors", { fetch })(report);

    expect(fetch).toHaveBeenCalledTimes(2);
    expect(fetch).toHaveBeenLastCalledWith(
      "https://ingest.test/errors",
      expect.objectContaining({
        method: "POST",
        keepalive: true,
        body: JSON.stringify(report),
      })
    );
  });

  it("swallows transport failures", async () => {
    const fetch = vi.fn(() => Promise.reject(new Error("offline")));

    expect(() => createBeaconSink("https://ingest.test/errors", { fetch })(report)).not.toThrow();
    await Promise.resolve();
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});

describe("classifyLiveblocksError", () => {
  it("treats an auth-endpoint rejection as an auth failure", () => {
    const result = classifyLiveblocksError({
      message: "Unauthorized",
      context: { type: "ROOM_CONNECTION_ERROR", code: -1, roomId: "board_1" },
    });

    expect(result).toEqual({
      kind: "auth",
      context: { liveblocksType: "ROOM_CONNECTION_ERROR", code: -1, roomId: "board_1" },
    });
  });

  it("treats other connection close codes as room-join failures", () => {
    for (const code of [4001, 4005, 4006]) {
      const { kind } = classifyLiveblocksError({
        message: "refused",
        context: { type: "ROOM_CONNECTION_ERROR", code, roomId: "board_1" },
      });
      expect(kind).toBe("room-join");
    }
  });

  it("files everything else under sync and tolerates missing fields", () => {
    expect(
      classifyLiveblocksError({ message: "too big", context: { type: "LARGE_MESSAGE_ERROR" } })
    ).toEqual({
      kind: "sync",
      context: { liveblocksType: "LARGE_MESSAGE_ERROR", code: null, roomId: null },
    });
  });
});
