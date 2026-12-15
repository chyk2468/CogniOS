import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useEscape } from "./useEscape";

afterEach(cleanup);

function Layer({ onClose, active = true }: { onClose: () => void; active?: boolean }) {
  useEscape(onClose, active);
  return null;
}

it("closes only the topmost open layer", () => {
  const closeWindow = vi.fn();
  const closeMenu = vi.fn();
  const view = (open: boolean) => (
    <>
      <Layer onClose={closeMenu} active={open} />
      <Layer onClose={closeWindow} />
    </>
  );
  const { rerender } = render(view(false));
  rerender(view(true));
  fireEvent.keyDown(window, { key: "Escape" });
  expect(closeMenu).toHaveBeenCalledOnce();
  expect(closeWindow).not.toHaveBeenCalled();

  rerender(view(false));
  fireEvent.keyDown(window, { key: "Escape" });
  expect(closeWindow).toHaveBeenCalledOnce();
});

it("leaves Escape to a field that already used it", () => {
  const onClose = vi.fn();
  render(
    <>
      <Layer onClose={onClose} />
      <input aria-label="name" onKeyDown={(e) => e.preventDefault()} />
    </>,
  );
  fireEvent.keyDown(screen.getByLabelText("name"), { key: "Escape" });
  expect(onClose).not.toHaveBeenCalled();
});
