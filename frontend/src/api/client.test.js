import { describe, it, expect } from "vitest";
import { extractApiError } from "./client";

describe("extractApiError", () => {
  it("returns string detail from FastAPI error responses", () => {
    const err = {
      response: {
        status: 409,
        data: { detail: "A user with this email already exists." },
      },
    };
    expect(extractApiError(err, "Fallback")).toBe(
      "A user with this email already exists."
    );
  });

  it("formats FastAPI 422 validation error arrays cleanly", () => {
    const err = {
      response: {
        status: 422,
        data: {
          detail: [
            {
              loc: ["body"],
              msg: "Value error, Password and confirm_password must match",
            },
          ],
        },
      },
    };
    expect(extractApiError(err, "Fallback")).toBe(
      "Password and confirm_password must match"
    );
  });

  it("returns server unreachable message for network errors and 502/503/504 proxy errors", () => {
    expect(extractApiError({ message: "Network Error" }, "Fallback")).toMatch(
      /unable to reach the eventra server/i
    );
    expect(
      extractApiError(
        { response: { status: 502, data: "" } },
        "Registration failed."
      )
    ).toMatch(/unable to reach the eventra server/i);
  });

  it("falls back when error has no recognizable detail", () => {
    expect(extractApiError({ response: { status: 500, data: {} } }, "Registration failed.")).toBe(
      "Registration failed."
    );
  });
});
