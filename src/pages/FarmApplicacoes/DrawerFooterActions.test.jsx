import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import DrawerFooterActions from "./DrawerFooterActions";

function renderFooter(props = {}) {
  const onLogout = jest.fn();
  render(
    <MemoryRouter>
      <DrawerFooterActions onLogout={onLogout} {...props} />
    </MemoryRouter>
  );
  return onLogout;
}

test("shows both actions in one row for eligible users", () => {
  const onLogout = renderFooter({ canAccessGeneralSystem: true });
  expect(screen.getByRole("group", { name: "Ações da conta" })).toHaveStyle({
    display: "grid",
    gridTemplateColumns: "repeat(2,minmax(0,1fr))"
  });
  expect(screen.getByRole("link", { name: "Sistema geral" })).toHaveAttribute("href", "/");
  fireEvent.click(screen.getByRole("button", { name: "Sair" }));
  expect(onLogout).toHaveBeenCalledTimes(1);
});

test("shows only a full-width logout action for exclusive FarmApplicacoes users", () => {
  renderFooter({ canAccessGeneralSystem: false });
  expect(screen.queryByRole("link", { name: "Sistema geral" })).not.toBeInTheDocument();
  expect(screen.getByRole("group", { name: "Ações da conta" })).toHaveStyle({
    gridTemplateColumns: "minmax(0,1fr)"
  });
  expect(screen.getByRole("button", { name: "Sair" })).toBeInTheDocument();
});

test("keeps the narrow desktop rail in one column with both accessible actions", () => {
  renderFooter({ canAccessGeneralSystem: true, compact: true });
  expect(screen.getByRole("group", { name: "Ações da conta" })).toHaveStyle({
    width: "44px",
    gridTemplateColumns: "minmax(0,1fr)"
  });
  expect(screen.getByRole("link", { name: "Sistema geral" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Sair" })).toBeInTheDocument();
});
