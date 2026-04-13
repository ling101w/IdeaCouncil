import json
from app.graph.state import AppState
from app.services.llm import call_llm, load_prompt, format_prompt
from app.schemas.opinions import AgentOpinion
from app.graph.characters import CHARACTER_REGISTRY

ROLE_AGENTS = [
    ("user_value_officer", "user_value"),
    ("product_manager", "product_manager"),
    ("business_officer", "business"),
    ("growth_officer", "growth"),
    ("execution_officer", "execution"),
]


def first_opinions_node(state: AppState) -> dict:
    clarified_idea = json.dumps(state["clarified_idea"], ensure_ascii=False, indent=2)
    opinions = []

    selected = state.get("selected_characters") or []
    if selected:
        agent_list = [
            (key, CHARACTER_REGISTRY[key]["prompt_file"])
            for key in selected
            if key in CHARACTER_REGISTRY
        ]
    else:
        agent_list = ROLE_AGENTS

    for agent_name, prompt_file in agent_list:
        template = load_prompt(prompt_file)
        prompt = format_prompt(template, clarified_idea=clarified_idea)
        result = call_llm(prompt, AgentOpinion, temperature=0.7)
        opinion = result.model_dump()
        opinion["agent_name"] = agent_name
        opinions.append(opinion)

    return {
        "first_opinions": opinions,
        "current_step": "first_opinions",
    }
