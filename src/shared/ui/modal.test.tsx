import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useRef, useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Modal } from "./modal";

function Harness({ onClosed = () => undefined }: { onClosed?: () => void }) {
  const [open, setOpen] = useState(false);
  const card = useRef<HTMLElement>(null);
  return (
    <>
      <section ref={card} aria-label="Cartão">
        <button type="button" onClick={() => setOpen(true)}>
          Ver tudo
        </button>
      </section>
      <Modal
        title="Análise de vendas"
        open={open}
        origin={card}
        onClose={() => {
          setOpen(false);
          onClosed();
        }}
      >
        <button type="button">Dentro</button>
      </Modal>
    </>
  );
}

function stubMotionPreference(allowsMotion: boolean) {
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query: string) =>
      ({
        matches:
          query === "(prefers-reduced-motion: no-preference)"
            ? allowsMotion
            : false,
        media: query,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }) as unknown as MediaQueryList,
  );
}

/** jsdom has no Web Animations API; this records what would be played. */
function stubAnimate() {
  const played: Keyframe[][] = [];
  Object.defineProperty(HTMLElement.prototype, "animate", {
    configurable: true,
    writable: true,
    value(keyframes: Keyframe[]) {
      played.push(keyframes);
      return { finished: Promise.resolve() } as unknown as Animation;
    },
  });
  return played;
}

afterEach(() => {
  vi.restoreAllMocks();
  Reflect.deleteProperty(HTMLElement.prototype, "animate");
});

describe("Modal", () => {
  it("opens as a dialog named by its title, with nothing of it on screen before", async () => {
    render(<Harness />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Dentro" })).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: "Ver tudo" }));

    const dialog = screen.getByRole("dialog", { name: "Análise de vendas" });
    expect(dialog).toHaveAttribute("open");
    expect(
      screen.getByRole("heading", { level: 2, name: "Análise de vendas" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Dentro" })).toBeInTheDocument();
  });

  it("closes with Escape and returns the focus to the control that opened it", async () => {
    const onClosed = vi.fn();
    render(<Harness onClosed={onClosed} />);
    const opener = screen.getByRole("button", { name: "Ver tudo" });
    opener.focus();
    await userEvent.keyboard("{Enter}");
    screen.getByRole("button", { name: "Dentro" }).focus();

    await userEvent.keyboard("{Escape}");

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(onClosed).toHaveBeenCalledTimes(1);
    expect(opener).toHaveFocus();
  });

  it("closes with the round Fechar button", async () => {
    render(<Harness />);
    const opener = screen.getByRole("button", { name: "Ver tudo" });
    await userEvent.click(opener);

    await userEvent.click(screen.getByRole("button", { name: "Fechar" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
  });

  it("grows from its card and returns to it when motion is allowed", async () => {
    stubMotionPreference(true);
    const played = stubAnimate();
    render(<Harness />);

    await userEvent.click(screen.getByRole("button", { name: "Ver tudo" }));
    expect(played).toHaveLength(1);
    expect(played[0].at(-1)).toMatchObject({ opacity: 1 });

    await userEvent.click(screen.getByRole("button", { name: "Fechar" }));
    expect(played).toHaveLength(2);
    expect(played[1][0]).toMatchObject({ opacity: 1 });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("plays no movement when the person prefers reduced motion", async () => {
    stubMotionPreference(false);
    const played = stubAnimate();
    render(<Harness />);

    await userEvent.click(screen.getByRole("button", { name: "Ver tudo" }));
    await userEvent.click(screen.getByRole("button", { name: "Fechar" }));

    expect(played).toEqual([]);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
