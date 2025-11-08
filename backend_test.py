import requests
import sys
from datetime import datetime

class AStarAPITester:
    def __init__(self, base_url="https://pathfinder-py.preview.emergentagent.com"):
        self.base_url = base_url
        self.tests_run = 0
        self.tests_passed = 0

    def run_test(self, name, method, endpoint, expected_status, data=None):
        """Run a single API test"""
        url = f"{self.base_url}/{endpoint}"
        headers = {'Content-Type': 'application/json'}

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, timeout=10)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers, timeout=10)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                if response.text:
                    print(f"Response: {response.json()}")
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                if response.text:
                    print(f"Response: {response.text}")

            return success, response.json() if response.text else {}

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            return False, {}

    def test_root_endpoint(self):
        """Test root API endpoint"""
        return self.run_test(
            "Root Endpoint",
            "GET",
            "api/",
            200
        )

    def test_pathfind_euclidean(self):
        """Test pathfinding with Euclidean heuristic"""
        nodes = [
            {"id": "A", "x": 100, "y": 100, "label": "A"},
            {"id": "B", "x": 300, "y": 100, "label": "B"},
            {"id": "C", "x": 500, "y": 100, "label": "C"},
            {"id": "D", "x": 200, "y": 300, "label": "D"},
            {"id": "E", "x": 400, "y": 300, "label": "E"}
        ]
        
        edges = [
            {"from": "A", "to": "B", "weight": 2},
            {"from": "A", "to": "D", "weight": 3},
            {"from": "B", "to": "C", "weight": 2},
            {"from": "B", "to": "E", "weight": 3},
            {"from": "D", "to": "E", "weight": 2},
            {"from": "C", "to": "E", "weight": 2}
        ]
        
        success, response = self.run_test(
            "Pathfind with Euclidean Heuristic",
            "POST",
            "api/pathfind",
            200,
            data={
                "nodes": nodes,
                "edges": edges,
                "start": "A",
                "goal": "C",
                "heuristic": "euclidean"
            }
        )
        
        if success and response.get('success'):
            print(f"   Path found: {response.get('path')}")
            print(f"   Cost: {response.get('cost')}")
            return True
        return False

    def test_pathfind_manhattan(self):
        """Test pathfinding with Manhattan heuristic"""
        nodes = [
            {"id": "A", "x": 100, "y": 100, "label": "A"},
            {"id": "B", "x": 300, "y": 100, "label": "B"},
            {"id": "C", "x": 500, "y": 100, "label": "C"},
            {"id": "D", "x": 200, "y": 300, "label": "D"},
            {"id": "E", "x": 400, "y": 300, "label": "E"}
        ]
        
        edges = [
            {"from": "A", "to": "B", "weight": 2},
            {"from": "A", "to": "D", "weight": 3},
            {"from": "B", "to": "C", "weight": 2},
            {"from": "B", "to": "E", "weight": 3},
            {"from": "D", "to": "E", "weight": 2},
            {"from": "C", "to": "E", "weight": 2}
        ]
        
        success, response = self.run_test(
            "Pathfind with Manhattan Heuristic",
            "POST",
            "api/pathfind",
            200,
            data={
                "nodes": nodes,
                "edges": edges,
                "start": "A",
                "goal": "C",
                "heuristic": "manhattan"
            }
        )
        
        if success and response.get('success'):
            print(f"   Path found: {response.get('path')}")
            print(f"   Cost: {response.get('cost')}")
            return True
        return False

    def test_no_path_scenario(self):
        """Test when no path exists between nodes"""
        nodes = [
            {"id": "A", "x": 100, "y": 100, "label": "A"},
            {"id": "B", "x": 300, "y": 100, "label": "B"},
            {"id": "C", "x": 500, "y": 100, "label": "C"}
        ]
        
        edges = [
            {"from": "A", "to": "B", "weight": 2}
        ]
        
        success, response = self.run_test(
            "No Path Scenario",
            "POST",
            "api/pathfind",
            200,
            data={
                "nodes": nodes,
                "edges": edges,
                "start": "A",
                "goal": "C",
                "heuristic": "euclidean"
            }
        )
        
        if success and not response.get('success'):
            print(f"   Correctly identified no path: {response.get('message')}")
            return True
        return False

    def test_invalid_heuristic(self):
        """Test with invalid heuristic"""
        nodes = [
            {"id": "A", "x": 100, "y": 100, "label": "A"},
            {"id": "B", "x": 300, "y": 100, "label": "B"}
        ]
        
        edges = [
            {"from": "A", "to": "B", "weight": 2}
        ]
        
        success, response = self.run_test(
            "Invalid Heuristic",
            "POST",
            "api/pathfind",
            400,
            data={
                "nodes": nodes,
                "edges": edges,
                "start": "A",
                "goal": "B",
                "heuristic": "invalid"
            }
        )
        
        return success

    def test_missing_start_node(self):
        """Test with missing start node"""
        nodes = [
            {"id": "A", "x": 100, "y": 100, "label": "A"},
            {"id": "B", "x": 300, "y": 100, "label": "B"}
        ]
        
        edges = [
            {"from": "A", "to": "B", "weight": 2}
        ]
        
        success, response = self.run_test(
            "Missing Start Node",
            "POST",
            "api/pathfind",
            400,
            data={
                "nodes": nodes,
                "edges": edges,
                "start": "Z",
                "goal": "B",
                "heuristic": "euclidean"
            }
        )
        
        return success

def main():
    print("=" * 60)
    print("A* Pathfinding API Test Suite")
    print("=" * 60)
    
    tester = AStarAPITester()
    
    # Run all tests
    tester.test_root_endpoint()
    tester.test_pathfind_euclidean()
    tester.test_pathfind_manhattan()
    tester.test_no_path_scenario()
    tester.test_invalid_heuristic()
    tester.test_missing_start_node()
    
    # Print results
    print("\n" + "=" * 60)
    print(f"📊 Tests passed: {tester.tests_passed}/{tester.tests_run}")
    print("=" * 60)
    
    return 0 if tester.tests_passed == tester.tests_run else 1

if __name__ == "__main__":
    sys.exit(main())
