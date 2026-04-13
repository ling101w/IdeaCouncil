import json
from app.graph.state import AppState
from app.services.llm import call_llm, load_prompt, format_prompt
from app.schemas.clarify import ClarifiedIdea


def clarify_idea_node(state: AppState) -> dict:
    template = load_prompt("clarify")
    answers = state.get("clarification_answers", {})
    if answers:
        answers_text = "\n".join([f"- {k}: {v}" for k, v in answers.items()])
    else:
        answers_text = "（用户未提供补充信息）"
    prompt = format_prompt(
        template,
        raw_idea=state["raw_idea"],
        user_goal=state.get("user_goal", "未指定"),
        user_constraints=", ".join(state.get("user_constraints", ["未指定"])),
        clarification_answers=answers_text,
    )
    result = call_llm(prompt, ClarifiedIdea, temperature=0.3)
    return {
        "clarified_idea": result.model_dump(),
        "current_step": "clarify_idea",
    }
