import json
from app.graph.state import AppState
from app.services.llm import call_llm
from app.schemas.review import PeerReview

REVIEW_PROMPT = """你是{agent_name}，现在你需要对其他角色的评审意见进行挑刺。

以下是其他角色的评审意见：
{other_opinions}

请你对每个其他角色做三件事：
1. 指出对方最有价值的一点（strong_point）
2. 指出对方最脆弱的一点（weak_point）
3. 指出对方忽略了什么（missing_assumption）

同时请反思：你自己之前忽略了什么？

注意：
- 你是带着职责找漏洞，不是骂街
- 每个批评都要有具体理由
- 必须对每个其他角色都给出评审"""


def peer_review_node(state: AppState) -> dict:
    opinions = state["first_opinions"]
    reviews = []

    for opinion in opinions:
        agent_name = opinion["agent_name"]
        other_opinions = [o for o in opinions if o["agent_name"] != agent_name]
        other_text = json.dumps(other_opinions, ensure_ascii=False, indent=2)

        prompt = REVIEW_PROMPT.format(
            agent_name=agent_name,
            other_opinions=other_text,
        )
        result = call_llm(prompt, PeerReview, temperature=0.7)
        review = result.model_dump()
        review["agent_name"] = agent_name
        reviews.append(review)

    return {
        "peer_reviews": reviews,
        "current_step": "peer_review",
    }
