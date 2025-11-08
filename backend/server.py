from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Dict, Optional, Tuple
import uuid
from datetime import datetime, timezone
import heapq
import math


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")


# Define Models
class Node(BaseModel):
    id: str
    x: float
    y: float
    label: str

class Edge(BaseModel):
    from_node: str = Field(alias="from")
    to_node: str = Field(alias="to")
    weight: float
    
    model_config = ConfigDict(populate_by_name=True)

class PathfindRequest(BaseModel):
    nodes: List[Node]
    edges: List[Edge]
    start: str
    goal: str
    heuristic: str = "euclidean"  # "euclidean" or "manhattan"

class PathfindResponse(BaseModel):
    success: bool
    path: Optional[List[str]] = None
    cost: Optional[float] = None
    explored_nodes: Optional[List[str]] = None
    message: Optional[str] = None


# A* Algorithm Implementation
class AStarPathfinder:
    def __init__(self, nodes: List[Node], edges: List[Edge], heuristic_type: str = "euclidean"):
        self.nodes = {node.id: node for node in nodes}
        self.heuristic_type = heuristic_type
        
        # Build adjacency list
        self.graph: Dict[str, List[Tuple[str, float]]] = {node.id: [] for node in nodes}
        for edge in edges:
            self.graph[edge.from_node].append((edge.to_node, edge.weight))
            # Assuming undirected graph
            self.graph[edge.to_node].append((edge.from_node, edge.weight))
    
    def heuristic(self, node_id: str, goal_id: str) -> float:
        """
        Heuristic function h(n) - estimates cost from node to goal.
        
        Two options:
        - Euclidean distance: sqrt((x2-x1)^2 + (y2-y1)^2)
        - Manhattan distance: |x2-x1| + |y2-y1|
        
        Both are admissible heuristics (never overestimate the actual cost).
        
        Note: The heuristic is scaled down by a factor of 100 to make it 
        compatible with typical edge weights. This ensures the heuristic 
        remains admissible and doesn't dominate the actual costs.
        """
        node = self.nodes[node_id]
        goal = self.nodes[goal_id]
        
        dx = abs(goal.x - node.x)
        dy = abs(goal.y - node.y)
        
        if self.heuristic_type == "manhattan":
            return (dx + dy) / 100.0
        else:  # euclidean
            return math.sqrt(dx * dx + dy * dy) / 100.0
    
    def find_path(self, start: str, goal: str) -> Tuple[Optional[List[str]], Optional[float], List[str]]:
        """
        A* algorithm implementation.
        
        Returns: (path, total_cost, explored_nodes)
        - path: List of node IDs from start to goal (None if no path found)
        - total_cost: Total cost of the path (None if no path found)
        - explored_nodes: List of all nodes explored during search
        
        Algorithm:
        1. f(n) = g(n) + h(n)
        2. g(n) = actual cost from start to n
        3. h(n) = heuristic estimate from n to goal
        4. Use priority queue (min-heap) ordered by f(n)
        """
        if start not in self.nodes or goal not in self.nodes:
            return None, None, []
        
        if start == goal:
            return [start], 0.0, [start]
        
        # Priority queue: (f_score, node_id)
        open_set = [(0, start)]
        
        # Track visited nodes
        came_from: Dict[str, str] = {}
        
        # g_score: cost from start to node
        g_score: Dict[str, float] = {node_id: float('inf') for node_id in self.nodes}
        g_score[start] = 0
        
        # f_score: g_score + heuristic
        f_score: Dict[str, float] = {node_id: float('inf') for node_id in self.nodes}
        f_score[start] = self.heuristic(start, goal)
        
        # Track explored nodes for visualization
        explored = []
        
        # Track nodes in open set
        open_set_hash = {start}
        
        while open_set:
            # Get node with lowest f_score
            current_f, current = heapq.heappop(open_set)
            open_set_hash.discard(current)
            
            # Add to explored list
            if current not in explored:
                explored.append(current)
            
            # Goal reached!
            if current == goal:
                # Reconstruct path
                path = [current]
                while current in came_from:
                    current = came_from[current]
                    path.append(current)
                path.reverse()
                return path, g_score[goal], explored
            
            # Explore neighbors
            for neighbor, weight in self.graph.get(current, []):
                # Calculate tentative g_score
                tentative_g = g_score[current] + weight
                
                # If this path to neighbor is better than any previous one
                if tentative_g < g_score[neighbor]:
                    # Record the best path
                    came_from[neighbor] = current
                    g_score[neighbor] = tentative_g
                    f_score[neighbor] = tentative_g + self.heuristic(neighbor, goal)
                    
                    # Add to open set if not already there
                    if neighbor not in open_set_hash:
                        heapq.heappush(open_set, (f_score[neighbor], neighbor))
                        open_set_hash.add(neighbor)
        
        # No path found
        return None, None, explored


# Add your routes to the router
@api_router.get("/")
async def root():
    return {"message": "A* Pathfinding API"}

@api_router.post("/pathfind", response_model=PathfindResponse)
async def find_path(request: PathfindRequest):
    """
    Find shortest path using A* algorithm.
    
    Parameters:
    - nodes: List of graph nodes with id, x, y coordinates, and label
    - edges: List of edges with from, to, and weight
    - start: Starting node ID
    - goal: Goal node ID
    - heuristic: "euclidean" or "manhattan"
    
    Returns:
    - path: List of node IDs forming the shortest path
    - cost: Total cost of the path
    - explored_nodes: Nodes explored during search
    """
    try:
        # Validate heuristic type
        if request.heuristic not in ["euclidean", "manhattan"]:
            raise HTTPException(status_code=400, detail="Heuristic must be 'euclidean' or 'manhattan'")
        
        # Validate nodes
        if not request.nodes:
            raise HTTPException(status_code=400, detail="No nodes provided")
        
        # Validate start and goal
        node_ids = {node.id for node in request.nodes}
        if request.start not in node_ids:
            raise HTTPException(status_code=400, detail=f"Start node '{request.start}' not found")
        if request.goal not in node_ids:
            raise HTTPException(status_code=400, detail=f"Goal node '{request.goal}' not found")
        
        # Create pathfinder and find path
        pathfinder = AStarPathfinder(request.nodes, request.edges, request.heuristic)
        path, cost, explored = pathfinder.find_path(request.start, request.goal)
        
        if path is None:
            return PathfindResponse(
                success=False,
                message="No path found between start and goal nodes"
            )
        
        return PathfindResponse(
            success=True,
            path=path,
            cost=round(cost, 2),
            explored_nodes=explored,
            message=f"Path found with cost {round(cost, 2)} using {request.heuristic} heuristic"
        )
    
    except HTTPException:
        raise
    except Exception as e:
        logging.error(f"Error in pathfinding: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
