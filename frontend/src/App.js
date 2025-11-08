import "@/App.css";
import GraphVisualizer from "@/components/GraphVisualizer";
import { Toaster } from "@/components/ui/sonner";

function App() {
  return (
    <div className="App">
      <GraphVisualizer />
      <Toaster position="top-right" />
    </div>
  );
}

export default App;
