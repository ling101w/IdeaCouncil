import json
from app.graph.state import AppState
from app.services.llm import call_llm
from app.schemas.revision import AgentRevision

REVISION_PROMPT = """你是{agent_name}，你之前对这个产品想法发表了第一轮评审意见。

现在你看到了其他角色对你观点的批评：
{reviews_of_you}

以及你对其他角色的评审：
{your_review}

请修正你的观点。你需要说明：
1. 哪些观点改变了（what_changed）
2. 为什么改变（reason_for_change）
3. 哪些地方你仍然坚持（what_remains）
4. 修正后的立场（revised_stance）

注意：
- 真正好的评审者能因为更好的理由修正认知
- 但也不需要为了妥协而妥协
- 如果别人的批评确实有道理，就承认并修正
- 如果你仍然坚持，说明为什么"""


def revision_node(state: AppState) -> dict:
    opinions = state["first_opinions"]
    reviews = state["peer_reviews"]
    revisions = []

    for opinion in opinions:
        agent_name = opinion["agent_name"]
        reviews_of_me = [r for r in reviews if r["agent_name"] != agent_name]
        my_review = [r for r in reviews if r["agent_name"] == agent_name]

        reviews_text = json.dumps(reviews_of_me, ensure_ascii=False, indent=2)
        my_review_text = json.dumps(my_review, ensure_ascii=False, indent=2) if my_review else "无"

        prompt = REVISION_PROMPT.format(
            agent_name=agent_name,
            reviews_of_you=reviews_text,
            your_review=my_review_text,
        )
        result = call_llm(prompt, AgentRevision, temperature=0.5)
        revision = result.model_dump()
        revision["agent_name"] = agent_name
        revisions.append(revision)

    return {
        "revisions": revisions,
        "current_step": "revision",
    }
