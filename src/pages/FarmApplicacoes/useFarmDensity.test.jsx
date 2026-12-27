import { act, render, renderHook, screen, fireEvent } from "@testing-library/react";
import useFarmDensity, {
  COMPACT_BREAKPOINTS,
  FARM_DENSITY_STORAGE_KEY,
  FARM_DESKTOP_QUERY
} from "./useFarmDensity";
import DensityToggle from "./DensityToggle";

let desktop;
let changeListeners;
let root;
let previousMatchMedia;
let previousCss;

beforeEach(() => {
  desktop = true;
  changeListeners = new Set();
  previousMatchMedia = window.matchMedia;
  previousCss = window.CSS;
  window.CSS = { supports: jest.fn(() => true) };
  window.matchMedia = jest.fn(query => ({
    media: query,
    get matches() { return desktop; },
    addListener: callback => changeListeners.add(callback),
    removeListener: callback => changeListeners.delete(callback),
    addEventListener: (_, callback) => changeListeners.add(callback),
    removeEventListener: (_, callback) => changeListeners.delete(callback)
  }));
  localStorage.clear();
  root = document.createElement("div");
  root.id = "root";
  document.body.append(root);
});

afterEach(() => {
  root.remove();
  window.matchMedia = previousMatchMedia;
  window.CSS = previousCss;
  localStorage.clear();
});

function setDesktop(value) {
  act(() => {
    desktop = value;
    changeListeners.forEach(callback => callback({ matches: value }));
  });
}

test("defaults to compact on desktop, only scales the app root and restores it on unmount", () => {
  const { result, unmount } = renderHook(useFarmDensity);
  expect(window.matchMedia).toHaveBeenCalledWith(FARM_DESKTOP_QUERY);
  expect(result.current.compact).toBe(true);
  expect(root).toHaveAttribute("data-farm-density", "compact");
  expect(document.body).not.toHaveAttribute("data-farm-density");
  expect(document.documentElement).not.toHaveAttribute("data-farm-density");
  unmount();
  expect(root).not.toHaveAttribute("data-farm-density");
});

test("saves normal density across route unmount and remount", () => {
  const { result, unmount } = renderHook(useFarmDensity);
  act(() => result.current.toggle());
  expect(result.current.compact).toBe(false);
  expect(root).not.toHaveAttribute("data-farm-density");
  expect(localStorage.getItem(FARM_DENSITY_STORAGE_KEY)).toBe("normal");
  unmount();
  expect(renderHook(useFarmDensity).result.current.compact).toBe(false);
});

test("mobile/tablet uses normal density and returns to saved compact mode on desktop", () => {
  const { result } = renderHook(useFarmDensity);
  setDesktop(false);
  expect(result.current.available).toBe(false);
  expect(result.current.compact).toBe(false);
  expect(root).not.toHaveAttribute("data-farm-density");
  expect(localStorage.getItem(FARM_DENSITY_STORAGE_KEY)).toBe("compact");
  setDesktop(true);
  expect(result.current.compact).toBe(true);
  expect(root).toHaveAttribute("data-farm-density", "compact");
});

test("falls back to normal when CSS zoom is not supported", () => {
  window.CSS.supports.mockReturnValue(false);
  const { result } = renderHook(useFarmDensity);
  expect(result.current.available).toBe(false);
  expect(root).not.toHaveAttribute("data-farm-density");
});

test("normal density is used when the screen is touch-only or narrow", () => {
  desktop = false;
  const { result } = renderHook(useFarmDensity);
  expect(result.current.compact).toBe(false);
  expect(root).not.toHaveAttribute("data-farm-density");
});

test("the toggle shows current percentage, changes preference and is hidden on mobile", () => {
  function Header() {
    return <DensityToggle density={useFarmDensity()} />;
  }
  render(<Header />);
  const button = screen.getByRole("button", { name: "Modo compacto da interface" });
  expect(button).toHaveTextContent("80%");
  expect(button).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(button);
  expect(button).toHaveTextContent("100%");
  expect(button).toHaveAttribute("aria-pressed", "false");
  setDesktop(false);
  expect(screen.queryByRole("button", { name: "Modo compacto da interface" })).not.toBeInTheDocument();
});

test("compact theme adapts the desktop split layout breakpoint to the effective width", () => {
  expect(COMPACT_BREAKPOINTS.lg).toBe(960);
  expect(COMPACT_BREAKPOINTS.xl).toBeCloseTo(1228.8);
});
