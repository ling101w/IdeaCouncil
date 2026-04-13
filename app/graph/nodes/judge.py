import json
from app.graph.state import AppState
from app.services.llm import call_llm, load_prompt, format_prompt
from app.schemas.judge import JudgeResult


def judge_node(state: AppState) -> dict:
    template = load_prompt("judge")
    prompt = format_prompt(
        template,
        clarified_idea=json.dumps(state["clarified_idea"], ensure_ascii=False, indent=2),
        first_opinions=json.dumps(state["first_opinions"], ensure_ascii=False, indent=2),
        peer_reviews=json.dumps(state["peer_reviews"], ensure_ascii=False, indent=2),
        revisions=json.dumps(state["revisions"], ensure_ascii=False, indent=2),
    )
    result = call_llm(prompt, JudgeResult, temperature=0.3)
    return {
        "judge_result": result.model_dump(),
        "current_step": "judge_synthesis",
    }
