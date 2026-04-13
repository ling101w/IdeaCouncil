from typing import TypedDict, List, Dict, Any, Optional


class AppState(TypedDict, total=False):
    raw_idea: str
    user_goal: str
    user_constraints: List[str]
    clarification_answers: Dict[str, str]
    selected_characters: List[str]

    clarified_idea: Dict[str, Any]

    first_opinions: List[Dict[str, Any]]
    peer_reviews: List[Dict[str, Any]]
    revisions: List[Dict[str, Any]]

    judge_result: Dict[str, Any]
    action_plan: Dict[str, Any]

    final_report: Dict[str, Any]

    current_step: str
    error: Optional[str]
