import { BoardProvider } from "./store";
import { VoiceProvider } from "./voice/engine/controller";
import { FilterRail, TopBar } from "./ui/Shell";
import { BoardHeader, KpiStrip, OrdersTable, TrendChart } from "./ui/Board";
import { VoiceDock } from "./voice/ui/VoiceDock";
import { SpotlightLayer } from "./voice/ui/Spotlight";
import { ActionCard, PreviewModal } from "./voice/ui/Action";
import { AnswerStrip, ComparePanel, FirstRun, SavingsToast, Wizard } from "./voice/ui/Panels";
import { AuditDrawer, HelpPopover } from "./voice/ui/Drawers";

export default function App() {
  return (
    <BoardProvider>
      <VoiceProvider>
        <div style={{ height: "100vh", display: "flex", flexDirection: "column" }}>
          <TopBar />
          <div style={{ flex: 1, display: "flex", minHeight: 0 }}>
            <FilterRail />
            <main style={{ flex: 1, overflowY: "auto", padding: "18px 22px 110px", minWidth: 0 }}>
              <BoardHeader />
              <AnswerStrip />
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <KpiStrip />
                <TrendChart />
                <OrdersTable />
              </div>
            </main>
          </div>
        </div>
        <SpotlightLayer />
        <ActionCard />
        <PreviewModal />
        <ComparePanel />
        <SavingsToast />
        <FirstRun />
        <VoiceDock />
        <AuditDrawer />
        <HelpPopover />
        <Wizard />
      </VoiceProvider>
    </BoardProvider>
  );
}
