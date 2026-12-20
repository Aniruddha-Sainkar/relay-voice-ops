import { useState } from "react";
import { BoardProvider } from "./store";
import { VoiceProvider } from "./voice/engine/controller";
import { SideNav, TopBar } from "./ui/Shell";
import { BoardHeader, Facts, FilterBar, OrdersTable, ViewTabs } from "./ui/Board";
import { SpotlightLayer } from "./voice/ui/Spotlight";
import { PreviewModal } from "./voice/ui/Action";
import { SagePanel, Wizard } from "./voice/ui/Panels";
import { AuditDrawer, HelpPopover, LegendDrawer } from "./voice/ui/Drawers";

export default function App() {
  const [legend, setLegend] = useState(false);
  return (
    <BoardProvider>
      <VoiceProvider>
        <div className="app">
          <TopBar />
          <div className="shell">
            <SideNav onLegend={() => setLegend(true)} />
            <main className="main">
              <BoardHeader />
              <FilterBar />
              <ViewTabs />
              <Facts />
              <div className="work">
                <OrdersTable />
                <SagePanel />
              </div>
            </main>
          </div>
        </div>
        <SpotlightLayer />
        <PreviewModal />
        <AuditDrawer />
        <HelpPopover />
        <LegendDrawer open={legend} onClose={() => setLegend(false)} />
        <Wizard />
      </VoiceProvider>
    </BoardProvider>
  );
}
