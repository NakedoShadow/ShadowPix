import Toolbar from "./components/Toolbar";
import Canvas from "./components/Canvas";
import FilterPanel from "./components/FilterPanel";
import { useImageStore } from "./stores/imageStore";

export default function App() {
  const isProcessing = useImageStore((s) => s.isProcessing);

  return (
    <div className="app">
      <Toolbar />
      <div className="workspace">
        <Canvas />
        <FilterPanel />
      </div>
      {isProcessing && (
        <div className="processing-overlay">
          <div className="processing-spinner" />
        </div>
      )}
    </div>
  );
}
