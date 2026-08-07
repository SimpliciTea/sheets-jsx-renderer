import { Content } from "./components/Content";
import { Dashboard } from "./components/Dashboard";
import { Sidebar } from "./components/Sidebar";
import { applyDashboardLayout } from "./layout-config";
import { renderRoot } from "./render-context";
import { getCoverSheet, wipeSheet } from "./utils";

export const renderDashboard = () => {
  const coverSheet = getCoverSheet();

  wipeSheet(coverSheet);
  applyDashboardLayout(coverSheet);

  renderRoot(<Dashboard />);
};

export const renderSidebar = () => {
  renderRoot(<Sidebar />);
};

export const renderContent = () => {
  renderRoot(<Content />);
};
