import { Content } from "./components/Content";
import { Dashboard } from "./components/Dashboard";
import { Sidebar } from "./components/Sidebar";
import { applyDashboardLayout } from "./layout-config";
import { renderRoot } from "./render-context";
import { getCoverSheet, wipeSheet } from "./utils";

// TODO: pull latest year programmatically from data sheets
const latestYear = 2026;

export const renderDashboard = () => {
  const coverSheet = getCoverSheet();

  wipeSheet(coverSheet);
  applyDashboardLayout(coverSheet);

  renderRoot(<Dashboard latestYear={latestYear} />);
};

export const renderSidebar = () => {
  renderRoot(<Sidebar latestYear={latestYear} />);
};

export const renderContent = () => {
  renderRoot(<Content latestYear={latestYear} />);
};
