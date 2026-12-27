import networkx as nx

def layout(edges):
    graph = nx.DiGraph()
    for a, b in edges:
        graph.add_edge(a, b, weight=graph.get_edge_data(a, b, {}).get('weight', 0) + 1)
    positions = {'spring': nx.spring_layout(graph, seed=42, iterations=70),
                 'circle': nx.circular_layout(graph)}
    return {mode: {key: point.tolist() for key, point in coords.items()}
            for mode, coords in positions.items()}
