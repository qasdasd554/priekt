import React, { useState, useRef, useEffect } from 'react';
import axios from 'axios';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { Trash2, Play, Info } from 'lucide-react';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const GraphVisualizer = () => {
  const canvasRef = useRef(null);
  const [nodes, setNodes] = useState([]);
  const [edges, setEdges] = useState([]);
  const [mode, setMode] = useState('node'); // 'node', 'edge', 'start', 'goal'
  const [selectedNode, setSelectedNode] = useState(null);
  const [startNode, setStartNode] = useState(null);
  const [goalNode, setGoalNode] = useState(null);
  const [heuristic, setHeuristic] = useState('euclidean');
  const [path, setPath] = useState([]);
  const [cost, setCost] = useState(null);
  const [isCalculating, setIsCalculating] = useState(false);

  const NODE_RADIUS = 25;
  const CANVAS_WIDTH = 800;
  const CANVAS_HEIGHT = 600;

  useEffect(() => {
    if (canvasRef.current) {
      drawGraph();
    }
  }, [nodes, edges, startNode, goalNode, path]);

  // Auto-load example on mount for testing
  useEffect(() => {
    setTimeout(() => {
      handleGenerateExample();
    }, 500);
  }, []);

  const drawGraph = () => {
    const canvas = canvasRef.current;
    if (!canvas) {
      console.log('Canvas not found');
      return;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      console.log('Context not found');
      return;
    }
    
    console.log('Drawing graph with', nodes.length, 'nodes and', edges.length, 'edges');
    ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Draw edges
    edges.forEach(edge => {
      const fromNode = nodes.find(n => n.id === edge.from);
      const toNode = nodes.find(n => n.id === edge.to);
      if (!fromNode || !toNode) return;

      const isInPath = path.length > 0 && 
        path.includes(edge.from) && 
        path.includes(edge.to) &&
        Math.abs(path.indexOf(edge.from) - path.indexOf(edge.to)) === 1;

      ctx.beginPath();
      ctx.moveTo(fromNode.x, fromNode.y);
      ctx.lineTo(toNode.x, toNode.y);
      ctx.strokeStyle = isInPath ? '#2e7d32' : '#90a4ae';
      ctx.lineWidth = isInPath ? 4 : 2;
      ctx.stroke();

      // Draw weight label
      const midX = (fromNode.x + toNode.x) / 2;
      const midY = (fromNode.y + toNode.y) / 2;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(midX - 15, midY - 10, 30, 20);
      ctx.fillStyle = '#424242';
      ctx.font = '12px Fira Sans';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(edge.weight.toFixed(1), midX, midY);
    });

    // Draw nodes
    nodes.forEach(node => {
      const isStart = node.id === startNode;
      const isGoal = node.id === goalNode;
      const isInPath = path.includes(node.id);
      const isSelected = node.id === selectedNode;

      ctx.beginPath();
      ctx.arc(node.x, node.y, NODE_RADIUS, 0, 2 * Math.PI);
      
      if (isStart) {
        ctx.fillStyle = '#1976d2';
      } else if (isGoal) {
        ctx.fillStyle = '#d32f2f';
      } else if (isInPath) {
        ctx.fillStyle = '#388e3c';
      } else {
        ctx.fillStyle = '#ffffff';
      }
      ctx.fill();

      ctx.strokeStyle = isSelected ? '#ff6f00' : '#424242';
      ctx.lineWidth = isSelected ? 3 : 2;
      ctx.stroke();

      // Draw label
      ctx.fillStyle = (isStart || isGoal || isInPath) ? '#ffffff' : '#424242';
      ctx.font = 'bold 14px Fira Sans';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(node.label, node.x, node.y);
    });
  };

  const handleCanvasClick = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const clickedNode = nodes.find(node => {
      const distance = Math.sqrt((node.x - x) ** 2 + (node.y - y) ** 2);
      return distance <= NODE_RADIUS;
    });

    if (mode === 'node' && !clickedNode) {
      // Add new node
      const newNode = {
        id: `node_${Date.now()}`,
        x,
        y,
        label: String.fromCharCode(65 + nodes.length) // A, B, C, ...
      };
      setNodes([...nodes, newNode]);
      toast.success(`Węzeł ${newNode.label} dodany`);
    } else if (mode === 'edge' && clickedNode) {
      // Add edge between selected nodes
      if (!selectedNode) {
        setSelectedNode(clickedNode.id);
        toast.info(`Wybrano węzeł ${clickedNode.label}. Kliknij inny węzeł, aby dodać krawędź.`);
      } else if (selectedNode !== clickedNode.id) {
        const fromNode = nodes.find(n => n.id === selectedNode);
        const toNode = clickedNode;
        const weight = Math.sqrt(
          (toNode.x - fromNode.x) ** 2 + (toNode.y - fromNode.y) ** 2
        );
        
        // Check if edge already exists
        const edgeExists = edges.some(e => 
          (e.from === selectedNode && e.to === clickedNode.id) ||
          (e.from === clickedNode.id && e.to === selectedNode)
        );
        
        if (!edgeExists) {
          const newEdge = {
            from: selectedNode,
            to: clickedNode.id,
            weight: parseFloat(weight.toFixed(2))
          };
          setEdges([...edges, newEdge]);
          toast.success(`Krawędź dodana z wagą ${newEdge.weight}`);
        } else {
          toast.error('Krawędź już istnieje!');
        }
        setSelectedNode(null);
      }
    } else if (mode === 'start' && clickedNode) {
      setStartNode(clickedNode.id);
      toast.success(`Węzeł startowy: ${clickedNode.label}`);
      setMode('node');
    } else if (mode === 'goal' && clickedNode) {
      setGoalNode(clickedNode.id);
      toast.success(`Węzeł docelowy: ${clickedNode.label}`);
      setMode('node');
    }
  };

  const handleFindPath = async () => {
    console.log('handleFindPath called');
    console.log('Start:', startNode, 'Goal:', goalNode);
    console.log('Nodes:', nodes.length, 'Edges:', edges.length);
    
    if (!startNode || !goalNode) {
      console.log('Missing start or goal node');
      toast.error('Wybierz węzeł startowy i docelowy!');
      return;
    }

    if (nodes.length === 0) {
      console.log('No nodes');
      toast.error('Dodaj węzły do grafu!');
      return;
    }

    setIsCalculating(true);
    setPath([]);
    setCost(null);

    try {
      console.log('Sending API request to:', `${API}/pathfind`);
      const response = await axios.post(`${API}/pathfind`, {
        nodes,
        edges,
        start: startNode,
        goal: goalNode,
        heuristic
      });

      console.log('API response:', response.data);

      if (response.data.success) {
        console.log('Path found:', response.data.path);
        setPath(response.data.path);
        setCost(response.data.cost);
        toast.success(`Ścieżka znaleziona! Koszt: ${response.data.cost}`);
      } else {
        console.log('No path found');
        toast.error(response.data.message || 'Nie znaleziono ścieżki');
      }
    } catch (error) {
      console.error('Error finding path:', error);
      console.error('Error details:', error.response?.data || error.message);
      toast.error('Błąd podczas szukania ścieżki');
    } finally {
      setIsCalculating(false);
    }
  };

  const handleClearGraph = () => {
    setNodes([]);
    setEdges([]);
    setStartNode(null);
    setGoalNode(null);
    setPath([]);
    setCost(null);
    setSelectedNode(null);
    toast.success('Graf wyczyszczony');
  };

  const handleGenerateExample = () => {
    console.log('Generating example graph...');
    const exampleNodes = [
      { id: 'A', x: 100, y: 100, label: 'A' },
      { id: 'B', x: 300, y: 100, label: 'B' },
      { id: 'C', x: 500, y: 100, label: 'C' },
      { id: 'D', x: 200, y: 300, label: 'D' },
      { id: 'E', x: 400, y: 300, label: 'E' },
      { id: 'F', x: 600, y: 300, label: 'F' },
      { id: 'G', x: 300, y: 500, label: 'G' },
      { id: 'H', x: 500, y: 500, label: 'H' },
    ];

    const exampleEdges = [
      { from: 'A', to: 'B', weight: 2 },
      { from: 'A', to: 'D', weight: 3 },
      { from: 'B', to: 'C', weight: 2 },
      { from: 'B', to: 'E', weight: 3 },
      { from: 'C', to: 'F', weight: 2 },
      { from: 'D', to: 'E', weight: 2 },
      { from: 'D', to: 'G', weight: 4 },
      { from: 'E', to: 'F', weight: 2 },
      { from: 'E', to: 'H', weight: 3 },
      { from: 'F', to: 'H', weight: 2 },
      { from: 'G', to: 'H', weight: 3 },
    ];

    console.log('Setting nodes:', exampleNodes.length);
    console.log('Setting edges:', exampleEdges.length);
    
    setNodes(exampleNodes);
    setEdges(exampleEdges);
    setStartNode('A');
    setGoalNode('H');
    setPath([]);
    setCost(null);
    toast.success('Przykładowy graf wygenerowany');
  };

  return (
    <div className="min-h-screen p-8" style={{ background: 'linear-gradient(135deg, #e8f5e9 0%, #c8e6c9 50%, #a5d6a7 100%)' }}>
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-5xl font-bold mb-3" style={{ fontFamily: 'Space Grotesk', color: '#1b5e20' }}>
            Algorytm A* - Wizualizacja
          </h1>
          <p className="text-lg" style={{ color: '#2e7d32' }}>
            Interaktywne narzędzie do znajdowania najkrótszej ścieżki w grafie
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Control Panel */}
          <div className="lg:col-span-1">
            <Card data-testid="control-panel" className="shadow-xl" style={{ background: 'rgba(255, 255, 255, 0.95)', backdropFilter: 'blur(10px)' }}>
              <CardHeader>
                <CardTitle style={{ fontFamily: 'Space Grotesk', color: '#1b5e20' }}>Panel Sterowania</CardTitle>
                <CardDescription>Twórz i analizuj graf</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Mode Selection */}
                <div className="space-y-2">
                  <label className="text-sm font-medium" style={{ color: '#2e7d32' }}>Tryb:</label>
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      data-testid="mode-node-btn"
                      variant={mode === 'node' ? 'default' : 'outline'}
                      onClick={() => { setMode('node'); setSelectedNode(null); }}
                      className="text-sm"
                      style={mode === 'node' ? { background: '#388e3c', color: 'white' } : {}}
                    >
                      Dodaj węzeł
                    </Button>
                    <Button
                      data-testid="mode-edge-btn"
                      variant={mode === 'edge' ? 'default' : 'outline'}
                      onClick={() => { setMode('edge'); setSelectedNode(null); }}
                      className="text-sm"
                      style={mode === 'edge' ? { background: '#388e3c', color: 'white' } : {}}
                    >
                      Dodaj krawędź
                    </Button>
                    <Button
                      data-testid="mode-start-btn"
                      variant={mode === 'start' ? 'default' : 'outline'}
                      onClick={() => setMode('start')}
                      className="text-sm"
                      style={mode === 'start' ? { background: '#1976d2', color: 'white' } : {}}
                    >
                      Węzeł start
                    </Button>
                    <Button
                      data-testid="mode-goal-btn"
                      variant={mode === 'goal' ? 'default' : 'outline'}
                      onClick={() => setMode('goal')}
                      className="text-sm"
                      style={mode === 'goal' ? { background: '#d32f2f', color: 'white' } : {}}
                    >
                      Węzeł cel
                    </Button>
                  </div>
                </div>

                {/* Heuristic Selection */}
                <div className="space-y-2">
                  <label className="text-sm font-medium" style={{ color: '#2e7d32' }}>Heurystyka:</label>
                  <Select data-testid="heuristic-select" value={heuristic} onValueChange={setHeuristic}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="euclidean">Euklidesowa</SelectItem>
                      <SelectItem value="manhattan">Manhattan</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-gray-600">
                    {heuristic === 'euclidean' 
                      ? 'h(n) = √((x₂-x₁)² + (y₂-y₁)²)'
                      : 'h(n) = |x₂-x₁| + |y₂-y₁|'}
                  </p>
                </div>

                {/* Action Buttons */}
                <div className="space-y-2 pt-4">
                  <Button
                    data-testid="find-path-btn"
                    onClick={handleFindPath}
                    disabled={isCalculating || !startNode || !goalNode}
                    className="w-full"
                    style={{ background: '#2e7d32', color: 'white' }}
                  >
                    <Play className="w-4 h-4 mr-2" />
                    {isCalculating ? 'Szukam...' : 'Znajdź ścieżkę'}
                  </Button>
                  <Button
                    data-testid="generate-example-btn"
                    onClick={handleGenerateExample}
                    variant="outline"
                    className="w-full"
                  >
                    Generuj przykład
                  </Button>
                  <Button
                    data-testid="clear-graph-btn"
                    onClick={handleClearGraph}
                    variant="destructive"
                    className="w-full"
                  >
                    <Trash2 className="w-4 h-4 mr-2" />
                    Wyczyść graf
                  </Button>
                </div>

                {/* Result Display */}
                {path.length > 0 && cost !== null && (
                  <Card data-testid="result-card" className="mt-4" style={{ background: '#c8e6c9' }}>
                    <CardContent className="pt-4">
                      <h4 className="font-semibold mb-2" style={{ color: '#1b5e20' }}>Wynik:</h4>
                      <p className="text-sm mb-1"><strong>Ścieżka:</strong> {path.join(' → ')}</p>
                      <p className="text-sm"><strong>Koszt całkowity:</strong> {cost}</p>
                    </CardContent>
                  </Card>
                )}

                {/* Info */}
                <Card className="mt-4" style={{ background: '#fff9c4' }}>
                  <CardContent className="pt-4">
                    <div className="flex items-start gap-2">
                      <Info className="w-4 h-4 mt-0.5 flex-shrink-0" style={{ color: '#f57f17' }} />
                      <div className="text-xs space-y-1">
                        <p><strong>Instrukcja:</strong></p>
                        <p>1. Kliknij na canvas, aby dodać węzły</p>
                        <p>2. Wybierz tryb "Dodaj krawędź" i kliknij dwa węzły</p>
                        <p>3. Ustaw węzeł startowy i docelowy</p>
                        <p>4. Wybierz heurystykę</p>
                        <p>5. Kliknij "Znajdź ścieżkę"</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </CardContent>
            </Card>
          </div>

          {/* Canvas */}
          <div className="lg:col-span-3">
            <Card data-testid="canvas-container" className="shadow-xl" style={{ background: 'rgba(255, 255, 255, 0.95)', backdropFilter: 'blur(10px)' }}>
              <CardHeader>
                <CardTitle style={{ fontFamily: 'Space Grotesk', color: '#1b5e20' }}>Graf</CardTitle>
                <CardDescription>
                  Węzły: {nodes.length} | Krawędzie: {edges.length}
                  {startNode && ` | Start: ${nodes.find(n => n.id === startNode)?.label}`}
                  {goalNode && ` | Cel: ${nodes.find(n => n.id === goalNode)?.label}`}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <canvas
                  data-testid="graph-canvas"
                  ref={canvasRef}
                  width={CANVAS_WIDTH}
                  height={CANVAS_HEIGHT}
                  onClick={handleCanvasClick}
                  style={{
                    border: '2px solid #81c784',
                    borderRadius: '8px',
                    cursor: mode === 'node' ? 'crosshair' : 'pointer',
                    background: '#f1f8e9',
                    width: '100%',
                    height: 'auto'
                  }}
                />
              </CardContent>
            </Card>

            {/* Algorithm Info */}
            <Card className="mt-6 shadow-xl" style={{ background: 'rgba(255, 255, 255, 0.95)', backdropFilter: 'blur(10px)' }}>
              <CardHeader>
                <CardTitle style={{ fontFamily: 'Space Grotesk', color: '#1b5e20' }}>Algorytm A*</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                  <div>
                    <h4 className="font-semibold mb-2" style={{ color: '#2e7d32' }}>Formuła podstawowa:</h4>
                    <p className="font-mono bg-gray-100 p-2 rounded">f(n) = g(n) + h(n)</p>
                  </div>
                  <div>
                    <h4 className="font-semibold mb-2" style={{ color: '#2e7d32' }}>g(n) - koszt rzeczywisty:</h4>
                    <p>Znany koszt dotarcia z węzła startowego do węzła n</p>
                  </div>
                  <div>
                    <h4 className="font-semibold mb-2" style={{ color: '#2e7d32' }}>h(n) - heurystyka:</h4>
                    <p>Szacowany koszt od węzła n do celu (nigdy nie zawyża rzeczywistego kosztu)</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
};

export default GraphVisualizer;
