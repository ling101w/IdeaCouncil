from langgraph.graph import StateGraph, END
from app.graph.state import AppState
from app.graph.nodes.clarify_idea import clarify_idea_node
from app.graph.nodes.first_opinions import first_opinions_node
from app.graph.nodes.peer_review import peer_review_node
from app.graph.nodes.revision import revision_node
from app.graph.nodes.judge import judge_node
from app.graph.nodes.action_plan import action_plan_node


def build_graph() -> StateGraph:
    graph = StateGraph(AppState)

    graph.add_node("clarify_idea", clarify_idea_node)
    graph.add_node("first_opinions", first_opinions_node)
    graph.add_node("peer_review", peer_review_node)
    graph.add_node("revision", revision_node)
    graph.add_node("judge_synthesis", judge_node)
    graph.add_node("action_plan", action_plan_node)

    graph.set_entry_point("clarify_idea")
    graph.add_edge("clarify_idea", "first_opinions")
    graph.add_edge("first_opinions", "peer_review")
    graph.add_edge("peer_review", "revision")
    graph.add_edge("revision", "judge_synthesis")
    graph.add_edge("judge_synthesis", "action_plan")
    graph.add_edge("action_plan", END)

    return graph.compile()
